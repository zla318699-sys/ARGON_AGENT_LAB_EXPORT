/**
 * Visual Quality Auditor (spec 10 and 31): how legible text is over what the browser actually
 * painted behind it. axe leaves text over images, gradients and glass "incomplete"; this measures
 * it. Every element that holds text is made transparent, the scope is captured once, and the
 * colour of each line of text is compared with every pixel left under that line. The worst pixel is
 * the result, so a light behind frosted glass or a sheen on satin counts as much as the student sees.
 */
import type { Locator } from '@playwright/test';

interface TextBox {
  label: string;
  colour: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Illegible {
  text: string;
  ratio: number;
  /** The background pixel that gave the worst ratio, as rgb(). */
  over: string;
}

export interface TextAudit {
  /** Lines of text measured, so an empty scope cannot pass by accident. */
  measured: number;
  /** Text below the minimum, worst line per text. */
  illegible: Illegible[];
}

/** Every line of text in `scope` against its painted backdrop. */
export async function auditText(scope: Locator, minimum = 4.5): Promise<TextAudit> {
  await scope.scrollIntoViewIfNeeded();
  const { width, boxes } = await scope.evaluate((root) => {
    const origin = root.getBoundingClientRect();
    const found: TextBox[] = [];
    const holders: HTMLElement[] = [];
    // Every colour is read before any text is hidden: a child inherits its parent's colour.
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      if (!(el instanceof HTMLElement)) continue;
      const style = getComputedStyle(el);
      // WCAG 1.4.3 sets no contrast for inactive controls; a disabled or loading button is dimmed on purpose.
      if (style.visibility === 'hidden' || el.closest(':disabled, [aria-disabled="true"]')) continue;
      const label = (el.textContent ?? '').trim().slice(0, 48);
      for (const node of Array.from(el.childNodes)) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
        // The line boxes of the text itself, not the element: its padding, corners and border are not under a glyph.
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of Array.from(range.getClientRects())) {
          if (r.width === 0 || r.height === 0) continue;
          found.push({
            label,
            colour: style.color,
            x: r.x - origin.x,
            y: r.y - origin.y,
            width: r.width,
            height: r.height,
          });
        }
        if (!holders.includes(el)) holders.push(el);
      }
    }
    for (const el of holders) {
      el.dataset['qaColour'] = el.style.getPropertyValue('color');
      el.style.setProperty('color', 'transparent', 'important');
    }
    return { width: origin.width, boxes: found };
  });
  const png = await scope.screenshot({ animations: 'disabled' });
  await scope.evaluate((root) => {
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-qa-colour]'))) {
      el.style.removeProperty('color');
      if (el.dataset['qaColour']) el.style.setProperty('color', el.dataset['qaColour']);
      delete el.dataset['qaColour'];
    }
    if (root instanceof HTMLElement && 'qaColour' in root.dataset) {
      root.style.removeProperty('color');
      delete root.dataset['qaColour'];
    }
  });

  // The capture is decoded on a blank page: the app's own CSP rightly refuses data: images.
  const decoder = await scope.page().context().newPage();
  try {
    const illegible = await decoder.evaluate(
      async ({ data, width, boxes, minimum }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const canvas = new OffscreenCanvas(img.width, img.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no 2d canvas');
        ctx.drawImage(img, 0, 0);
        const px = ctx.getImageData(0, 0, img.width, img.height).data;
        const scale = img.width / width;
        const linear = (c: number) => {
          const s = c / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        const luminance = (r: number, g: number, b: number) =>
          0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

        const failures: { text: string; ratio: number; over: string }[] = [];
        for (const box of boxes) {
          const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(box.colour);
          if (!m) throw new Error(`unreadable text colour ${box.colour} for "${box.label}"`);
          const [tr, tg, tb] = [Number(m[1]), Number(m[2]), Number(m[3])];
          const alpha = m[4] === undefined ? 1 : Number(m[4]);
          let worst = Infinity;
          let over = '';
          const x0 = Math.max(0, Math.floor(box.x * scale));
          const y0 = Math.max(0, Math.floor(box.y * scale));
          const x1 = Math.min(img.width, Math.ceil((box.x + box.width) * scale));
          const y1 = Math.min(img.height, Math.ceil((box.y + box.height) * scale));
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              const i = (y * img.width + x) * 4;
              const [br, bg, bb] = [px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0];
              const lt = luminance(
                alpha * tr + (1 - alpha) * br,
                alpha * tg + (1 - alpha) * bg,
                alpha * tb + (1 - alpha) * bb,
              );
              const lb = luminance(br, bg, bb);
              const ratio = (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
              if (ratio < worst) {
                worst = ratio;
                over = `rgb(${br} ${bg} ${bb})`;
              }
            }
          }
          const known = failures.find((f) => f.text === box.label);
          const ratio = Math.round(worst * 100) / 100;
          if (worst >= minimum || (known && known.ratio <= ratio)) continue;
          if (known) Object.assign(known, { ratio, over });
          else failures.push({ text: box.label, ratio, over });
        }
        return failures;
      },
      { data: png.toString('base64'), width, boxes, minimum },
    );
    return { measured: boxes.length, illegible };
  } finally {
    await decoder.close();
  }
}
