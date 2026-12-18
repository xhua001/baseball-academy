"""Import the v4 portrait expressions and CGs. See docs/gpt_art_prompts_v4.md."""

import argparse
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile

from PIL import Image, ImageDraw, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parents[2]
HEROES = ("xiaoxia", "zhiqiu", "shuyao", "wen_zhixia", "lu_zhaoning")
EXPRESSIONS = ("normal", "happy", "blush", "surprised", "tearful")
SCENES = (
    "v4_date_xiaoxia", "v4_date_zhiqiu", "v4_date_shuyao",
    "v4_date_zhixia", "v4_date_zhaoning", "v4_confess_zhixia",
    "v4_confess_zhaoning", "v4_epilogue_allstars", "v4_bg_wutong_cafe",
    "v4_bg_riverside_sunset", "v4_bg_bund_night", "v4_bg_summer_festival",
)
SPRITE_SIZE = (512, 768)
SCENE_SIZE = (1280, 720)
SHEET = "contact_sheet.jpg"

# Each key is also a valid flat PNG stem. Paths on the right are game-relative.
ASSETS = {
    f"{hero}_{face}": Path("heroines", hero, face + ".webp")
    for hero in HEROES for face in EXPRESSIONS
}
ASSETS.update({name: Path("cg", name + ".webp") for name in SCENES})


def collect(raw):
    names = {stem: dest for stem, dest in ASSETS.items()}
    for dest in ASSETS.values():
        names[dest.with_suffix("").as_posix()] = dest
        if dest.parts[0] == "heroines":
            names[f"{dest.parent.name}/{dest.stem}"] = dest
    found = {}
    for path in sorted(raw.rglob("*")):
        if not path.is_file() or path == raw / SHEET or path.name in {".DS_Store", "Thumbs.db"}:
            continue
        key = path.relative_to(raw).with_suffix("").as_posix()
        if key not in names or path.suffix.lower() != ".png":
            raise ValueError(f"Unexpected filename: {path}")
        dest = names[key]
        if dest in found:
            raise ValueError(f"Duplicate inputs: {found[dest]} and {path}")
        found[dest] = path
    return found


def align_sprite(image):
    rgba = image.convert("RGBA")
    alpha = rgba.getchannel("A")
    lo, hi = alpha.getextrema()
    if lo > 12 or hi < 128:
        raise ValueError("Expected a visible subject on a transparent PNG background")
    # Suppress stray low-opacity pixels. Replace pale fringe RGB with neighboring
    # colors weighted by opacity, without blurring opaque line work.
    alpha = alpha.point(lambda a: max(0, (a - 12) * 255 / 243))
    rgba.putalpha(alpha)
    blurred = rgba.convert("RGBa").filter(ImageFilter.BoxBlur(2)).convert("RGBA")
    edge = alpha.point(lambda a: max(0, 255 - 2 * a))
    rgba = Image.composite(blurred, rgba, edge)
    rgba.putalpha(alpha)
    figure = rgba.crop(alpha.getbbox())
    # Leave 8% headroom unless the shoulders constrain the fit.
    figure = ImageOps.contain(figure, (512, 707), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", SPRITE_SIZE)
    canvas.paste(figure, ((512 - figure.width) // 2, 768 - figure.height))
    return canvas


def encode(path, sprite):
    with Image.open(path, formats=["PNG"]) as source:
        width, height = source.size
        ratios = (2 / 3,) if sprite else (3 / 2, 16 / 9)
        min_w, min_h = SPRITE_SIZE if sprite else SCENE_SIZE
        if (width < min_w or height < min_h
                or min(abs(width / height - ratio) for ratio in ratios) > 0.015):
            expected = "2:3" if sprite else "3:2 or 16:9"
            raise ValueError(f"{width}x{height}, expected {expected} and at least {min_w}x{min_h}")
        if sprite:
            result = align_sprite(source)
        else:
            if source.convert("RGBA").getchannel("A").getextrema()[0] != 255:
                raise ValueError("Expected an opaque CG")
            result = ImageOps.fit(source.convert("RGB"), SCENE_SIZE, Image.Resampling.LANCZOS)
    # 25 x 150 KB + 12 x 180 KB fits in the 6 MB increment.
    for quality in (90, 84, 76, 68, 58, 48, 38):
        buf = BytesIO()
        result.save(buf, "WEBP", quality=quality, method=5)
        if buf.tell() <= (150_000 if sprite else 180_000):
            return buf.getvalue()
    raise ValueError("WebP exceeds budget. Reduce texture noise in source art.")


def check(data, sprite):
    with Image.open(BytesIO(data), formats=["WEBP"]) as image:
        image.load()
        if image.size != (SPRITE_SIZE if sprite else SCENE_SIZE):
            raise ValueError(f"Unexpected WebP dimensions: {image.size}")
        if len(data) > (150_000 if sprite else 180_000):
            raise ValueError("Oversized WebP")
        if sprite:
            alpha = image.convert("RGBA").getchannel("A")
            bounds = alpha.getbbox()
            if not bounds or alpha.getextrema()[0] != 0:
                raise ValueError("Missing subject or transparency")
            left, _, right, bottom = bounds
            if abs(left + right - 512) > 4 or bottom < 766:
                raise ValueError("Check bottom-center alignment")
        elif image.mode != "RGB":
            raise ValueError("Expected an opaque CG")


def contact_sheet(available):
    sheet = Image.new("RGB", (1200, 5 * 240 + 3 * 190), "#122336")
    draw = ImageDraw.Draw(sheet)
    for i, (label, dest) in enumerate(ASSETS.items()):
        if i < 25:
            x, y, w, h = i % 5 * 240, i // 5 * 240, 240, 240
        else:
            x, y, w, h = (i - 25) % 4 * 300, 1200 + (i - 25) // 4 * 190, 300, 190
        draw.rectangle((x + 3, y + 3, x + w - 4, y + h - 26), fill="#58778e")
        if dest in available:
            with Image.open(BytesIO(available[dest])) as original:
                thumb = original.convert("RGBA")
                thumb.thumbnail((w - 8, h - 30), Image.Resampling.LANCZOS)
                sheet.paste(thumb, (x + (w - thumb.width) // 2, y + h - 26 - thumb.height), thumb)
        else:
            draw.text((x + 10, y + 10), "PENDING", fill="#ffdda7")
        draw.text((x + 8, y + h - 20), label, fill="white")
    buf = BytesIO()
    sheet.save(buf, "JPEG", quality=93)
    return buf.getvalue()


def write_atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = NamedTemporaryFile(dir=path.parent, delete=False)
    staging = Path(temp.name)
    try:
        with temp:
            temp.write(data)
        staging.replace(path)
    finally:
        staging.unlink(missing_ok=True)


def run(args):
    inputs = collect(args.raw)
    available = {}
    missing = []
    # Preflight the entire batch before replacing any game asset. Incremental
    # imports retain earlier expressions, which are included in the proof sheet.
    for dest in ASSETS.values():
        path = inputs.get(dest, args.output / dest)
        sprite = dest.parts[0] == "heroines"
        if not path.is_file():
            missing.append(dest.as_posix())
            continue
        try:
            data = encode(path, sprite) if dest in inputs else path.read_bytes()
            if args.verify or args.strict:
                check(data, sprite)
            available[dest] = data
        except (OSError, ValueError) as exc:
            raise ValueError(f"{path}: {exc}") from exc
    if missing:
        print(f"Pending ({len(missing)}): " + ", ".join(missing))
        if args.strict or not available:
            raise ValueError("Incomplete set. No outputs written.")
    proof = contact_sheet(available)
    for dest in inputs:
        write_atomic(args.output / dest, available[dest])
    write_atomic(args.raw / SHEET, proof)
    print(f"Imported {len(inputs)}, available {len(available)}/37, "
          f"{sum(map(len, available.values())):,} bytes. Sheet: {args.raw / SHEET}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw", type=Path, default=ROOT / "raw_gpt_assets")
    parser.add_argument("--output", type=Path, default=ROOT / "public/assets/manga")
    parser.add_argument("--verify", action="store_true", help="Decode and validate converted and prior WebPs")
    parser.add_argument("--strict", action="store_true", help="Verify and require all 37 assets")
    try:
        run(parser.parse_args())
    except (OSError, ValueError) as error:
        parser.exit(1, f"Import failed: {error}\n")
