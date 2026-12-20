#!/usr/bin/env python3
"""Generate simple PNG icons without third-party libraries."""
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path, w, h, rgba_fn):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            raw.extend(rgba_fn(x, y, w, h))
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def icon_pixel(x, y, w, h):
    cx, cy = w / 2, h / 2
    nx = (x - cx) / (w * 0.42)
    ny = (y - cy) / (h * 0.42)
    r = (nx * nx + ny * ny) ** 0.5
    # night background
    bg = (5, 7, 13, 255)
    if r > 1.05:
        return bg
    # shield
    shield = abs(nx) * 0.85 + max(0, ny) * 0.55 < 0.92 and ny > -0.85
    if not shield:
        return (10, 16, 28, 255) if r < 1.0 else bg
    if nx < 0:
        col = (92, 225, 255, 255)
    else:
        col = (255, 77, 109, 255)
    # gold rim
    edge = abs(nx) * 0.85 + max(0, ny) * 0.55
    if edge > 0.82 or ny < -0.74:
        col = (244, 210, 122, 255)
    # center split
    if abs(nx) < 0.04:
        col = (244, 239, 226, 255)
    return col


def main():
    write_png(os.path.join(ROOT, "icons", "icon-192.png"), 192, 192, icon_pixel)
    write_png(os.path.join(ROOT, "icons", "icon-512.png"), 512, 512, icon_pixel)
    write_png(os.path.join(ROOT, "favicon.png"), 64, 64, icon_pixel)
    write_png(os.path.join(ROOT, "apple-touch-icon.png"), 180, 180, icon_pixel)
    print("icons written")


if __name__ == "__main__":
    main()
