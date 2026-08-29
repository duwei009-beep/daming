from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image


def cleanup(src: Path, out: Path, preview: Path | None = None, pad: int = 24) -> None:
    im = Image.open(src).convert("RGBA")
    rgb = np.array(im.convert("RGB")).astype(np.int16)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)

    # Detect light neutral checkerboard / fake transparent backgrounds connected
    # to the image border. This avoids deleting enclosed white garment details.
    candidate = (r > 215) & (g > 215) & (b > 215) & ((mx - mn) < 38)
    h, w = candidate.shape
    bg = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if candidate[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if candidate[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if candidate[y, 0] and not bg[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if candidate[y, w - 1] and not bg[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    neighbors = [
        (-1, 0),
        (1, 0),
        (0, -1),
        (0, 1),
        (-1, -1),
        (-1, 1),
        (1, -1),
        (1, 1),
    ]
    while q:
        y, x = q.popleft()
        for dy, dx in neighbors:
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and candidate[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    arr = np.array(im)
    alpha = arr[..., 3]
    if alpha.min() == 255:
        alpha = np.where(bg, 0, 255).astype(np.uint8)
    else:
        alpha = np.where(bg, 0, alpha).astype(np.uint8)
    arr[..., 3] = alpha
    out_im = Image.fromarray(arr, "RGBA")

    a = np.array(out_im.getchannel("A"))
    ys, xs = np.where(a > 0)
    if len(xs):
        out_im = out_im.crop(
            (
                max(0, int(xs.min()) - pad),
                max(0, int(ys.min()) - pad),
                min(w, int(xs.max()) + pad + 1),
                min(h, int(ys.max()) + pad + 1),
            )
        )

    out.parent.mkdir(parents=True, exist_ok=True)
    out_im.save(out)

    if preview:
        preview.parent.mkdir(parents=True, exist_ok=True)
        bg_im = Image.new("RGBA", out_im.size, (35, 45, 65, 255))
        Image.alpha_composite(bg_im, out_im).convert("RGB").save(preview, quality=95)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("src", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--preview", type=Path)
    parser.add_argument("--pad", type=int, default=24)
    args = parser.parse_args()
    cleanup(args.src, args.out, args.preview, args.pad)


if __name__ == "__main__":
    main()
