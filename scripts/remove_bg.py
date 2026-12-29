"""
LUXEL AR Try-On Garment Background Removal CLI
Batch-processes product images into clean RGBA transparent PNG cutouts
inside client/public/ar-assets/*_cutout.png using `rembg`.

Usage:
  # Process a single local image or URL:
  python scripts/remove_bg.py --input path/to/hoodie.jpg --slug luxel-hoodie

  # Batch-process all images inside a folder:
  python scripts/remove_bg.py --dir ./raw_garments

  # Batch-process seeded catalog images directly into client/public/ar-assets/:
  python scripts/remove_bg.py --seed-catalog
"""

import argparse
import io
import os
import sys
import urllib.request
from PIL import Image

try:
    from rembg import remove
except ImportError:
    print(
        "Missing dependency 'rembg'. Install with:\n"
        "  pip install rembg onnxruntime pillow\n",
        file=sys.stderr,
    )
    sys.exit(1)

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_DIR = os.path.join(ROOT_DIR, "client", "public", "ar-assets")

SEED_GARMENTS = [
    ("urbanvogue-heavyweight-oversized-hoodie", "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=80"),
    ("urbanvogue-tactical-cargo-pant", "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=80"),
    ("urbanvogue-acid-wash-boxy-tee", "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80"),
    ("urbanvogue-reflective-windbreaker", "https://images.unsplash.com/photo-1548883354-7622d03aca27?auto=format&fit=crop&w=800&q=80"),
    ("aerostride-velocity-x-nitro", "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80"),
    ("aerostride-pulse-retro-90s", "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80"),
    ("aerostride-cloudwalk-loafers", "https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&w=800&q=80"),
    ("aerostride-aeroair-high-top", "https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?auto=format&fit=crop&w=800&q=80"),
]


def load_image_bytes(source: str) -> bytes:
    if source.startswith(("http://", "https://")):
        req = urllib.request.Request(source, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.read()
    with open(source, "rb") as f:
        return f.read()


def trim_transparent_padding(img: Image.Image) -> Image.Image:
    """Crop excess empty transparent border around the segmented garment."""
    bbox = img.getbbox()
    if bbox:
        return img.crop(bbox)
    return img


def process_one(source: str, slug: str, out_dir: str = OUT_DIR) -> str:
    os.makedirs(out_dir, exist_ok=True)
    raw_bytes = load_image_bytes(source)
    cutout_bytes = remove(raw_bytes)
    img = Image.open(io.BytesIO(cutout_bytes)).convert("RGBA")
    img = trim_transparent_padding(img)
    out_path = os.path.join(out_dir, f"{slug}_cutout.png")
    img.save(out_path, format="PNG")
    print(f"Saved transparent cutout: {out_path} ({img.width}x{img.height})")
    return out_path


def main():
    parser = argparse.ArgumentParser(description="Remove garment image backgrounds into transparent PNG cutouts.")
    parser.add_argument("--input", help="Path or URL to a single garment image")
    parser.add_argument("--slug", help="Output slug (creates <slug>_cutout.png)")
    parser.add_argument("--dir", help="Process all jpg/png/webp images inside a directory")
    parser.add_argument("--seed-catalog", action="store_true", help="Process seeded LUXEL catalog images")
    args = parser.parse_args()

    if args.seed_catalog:
        for slug, url in SEED_GARMENTS:
            try:
                process_one(url, slug)
            except Exception as exc:
                print(f"Warning: failed to process {slug}: {exc}", file=sys.stderr)
    elif args.input:
        slug = args.slug or os.path.splitext(os.path.basename(args.input))[0]
        process_one(args.input, slug)
    elif args.dir:
        for fname in os.listdir(args.dir):
            if fname.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
                slug = os.path.splitext(fname)[0]
                process_one(os.path.join(args.dir, fname), slug)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
