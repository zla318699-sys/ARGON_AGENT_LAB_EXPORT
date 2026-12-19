// Fixture for no-dangerous-html: no raw HTML sinks.
declare const html: string;
declare const el: HTMLElement;

export function Bad() {
  // ruleid: no-dangerous-html
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

export function BadWithChildren() {
  // ruleid: no-dangerous-html
  return <section className="x" dangerouslySetInnerHTML={{ __html: html }}></section>;
}

export function Good() {
  // ok: no-dangerous-html
  return <div className="x">{html}</div>;
}

// ruleid: no-dangerous-html
el.innerHTML = html;
// ruleid: no-dangerous-html
el.outerHTML = html;
// ruleid: no-dangerous-html
el.insertAdjacentHTML('beforeend', html);
// ruleid: no-dangerous-html
document.write(html);
// ok: no-dangerous-html
el.textContent = html;
