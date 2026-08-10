from __future__ import annotations

import json
import shutil
from pathlib import Path

from PIL import Image


PROJECT_ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOT = Path(r"F:\GameResearch\KingdomRushAlliance_Extracted\art_assets\sprites\ipadhd_bc3\go_towers_dwarf")
OUTPUT_ROOT = PROJECT_ROOT / "public/assets/sprites/towers/research/dwarf-lvl1"

CANVAS = (208, 224)
FRAME_COUNT = 45

BLOCKS = {
    "side": (1, 46),
    "diagonal_down": (47, 92),
    "down": (93, 138),
    "up": (139, 184),
    "diagonal_up": (185, 230),
}

DIRECTIONS = (
    ("east", "side", False),
    ("southeast", "diagonal_down", False),
    ("south", "down", False),
    ("southwest", "diagonal_down", True),
    ("west", "side", True),
    ("northwest", "diagonal_up", True),
    ("north", "up", False),
    ("northeast", "diagonal_up", False),
)


def rgba(path: Path) -> Image.Image:
    return Image.open(path).convert("RGBA")


def on_canvas(image: Image.Image) -> Image.Image:
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    canvas.alpha_composite(image, ((CANVAS[0] - image.width) // 2, (CANVAS[1] - image.height) // 2))
    return canvas


def source_frame(index: int) -> Image.Image:
    frame = on_canvas(
        rgba(SOURCE_ROOT / f"tower_dwarf_dwarf_lvl1_{index:04d}.png")
    )
    return frame


def mirrored(image: Image.Image, flip_x: bool) -> Image.Image:
    return image.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flip_x else image


def frame_index(block: str, offset: int) -> int:
    first, last = BLOCKS[block]
    if offset == 0:
        return first
    return min(last, first + offset)


def main() -> None:
    if not SOURCE_ROOT.exists():
        raise SystemExit(f"找不到资源目录: {SOURCE_ROOT}")
    base_source = SOURCE_ROOT / "tower_dwarf_build.png"
    if not base_source.exists():
        raise SystemExit(f"找不到塔底: {base_source}")

    if OUTPUT_ROOT.exists():
        shutil.rmtree(OUTPUT_ROOT)
    OUTPUT_ROOT.mkdir(parents=True, exist_ok=True)

    base = on_canvas(rgba(base_source))
    base.save(OUTPUT_ROOT / "base.png", optimize=True)

    for direction, block, flip_x in DIRECTIONS:
        idle = mirrored(source_frame(frame_index(block, 0)), flip_x)
        idle.save(OUTPUT_ROOT / f"idle-{direction}.png", optimize=True)
        for output_index in range(1, FRAME_COUNT + 1):
            frame = mirrored(source_frame(frame_index(block, output_index)), flip_x)
            frame.save(
                OUTPUT_ROOT / f"body-{direction}-{output_index:04d}.png",
                optimize=True,
            )

    icon = base.copy()
    icon.alpha_composite(mirrored(source_frame(1), False))
    bbox = icon.getchannel("A").getbbox()
    if bbox:
        icon = icon.crop(bbox)
    icon.thumbnail((112, 112), Image.Resampling.LANCZOS)
    icon_canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    icon_canvas.alpha_composite(icon, ((128 - icon.width) // 2, (128 - icon.height) // 2))
    icon_canvas.save(OUTPUT_ROOT / "icon.png", optimize=True)

    metadata = {
        "source": str(SOURCE_ROOT),
        "baseAsset": "tower_dwarf_build.png",
        "bodyAsset": "tower_dwarf_dwarf_lvl1_0001.png..0230.png",
        "frameSize": list(CANVAS),
        "frameCount": FRAME_COUNT,
        "directionBlocks": BLOCKS,
        "directions": [direction for direction, _, _ in DIRECTIONS],
        "note": "复用燃油塔的分离底座、5组方向动作、45帧攻击和8方向镜像规则。",
    }
    (OUTPUT_ROOT / "pipeline-meta.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
