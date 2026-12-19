"""Renders the PWA PNG icons from the same shapes as public/icons/icon.svg. Needs Pillow."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
S = 1024
STOPS = [(56, 217, 206), (187, 223, 255), (167, 139, 250)]  # Aurora, Ice Blue, Lavender


def render(size: int, rounded: bool = True, scale: float = 1.0) -> Image.Image:
    base = Image.new("RGBA", (S, S), (11, 16, 38, 255))  # Midnight
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse((500, -300, 1300, 500), fill=(99, 102, 241, 200))  # Indigo
    g.ellipse((-350, 150, 450, 850), fill=(56, 217, 206, 120))  # Aurora
    base = Image.alpha_composite(base, glow.filter(ImageFilter.GaussianBlur(160)))

    mask = Image.new("L", (S, S), 255 if not rounded else 0)
    if rounded:
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 112 / 512), fill=255)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    img.paste(base, (0, 0), mask)

    grad = Image.new("RGBA", (S, S))
    gd = ImageDraw.Draw(grad)
    for x in range(S):
        t = x / (S - 1)
        a, b, u = (STOPS[0], STOPS[1], t / 0.55) if t < 0.55 else (STOPS[1], STOPS[2], (t - 0.55) / 0.45)
        gd.line([(x, 0), (x, S)], fill=tuple(int(a[k] + (b[k] - a[k]) * u) for k in range(3)) + (255,))
    c, f = S / 2, S / 512 * scale
    pts = [(c + (x - 256) * f, c + (y - 256) * f) for x, y in [(256, 112), (392, 392), (328, 392), (256, 240), (184, 392), (120, 392)]]
    mark = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mark).polygon(pts, fill=255)
    img.paste(grad, (0, 0), mark)
    return img.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    render(192).save(OUT / "icon-192.png")
    render(512).save(OUT / "icon-512.png")
    render(180, rounded=False).save(OUT / "apple-touch-icon.png")
    render(512, rounded=False, scale=0.72).save(OUT / "icon-maskable-512.png")  # inside the maskable safe zone
