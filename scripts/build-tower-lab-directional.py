from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

from PIL import Image


PROJECT_ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOT = Path(r"F:\GameResearch\KingdomRushAlliance_Extracted\art_assets\sprites\ipadhd_bc3")
OUTPUT_ROOT = PROJECT_ROOT / "public/assets/sprites/towers/research"

FRAME_COUNT = 45
DIRECTIONS = (
    ("east", 0, "front"),
    ("southeast", 45, "front"),
    ("south", 90, "front"),
    ("southwest", 135, "back"),
    ("west", 180, "back"),
    ("northwest", 225, "back"),
    ("north", 270, "back"),
    ("northeast", 315, "front"),
)


def rgba(path: Path) -> Image.Image:
    return Image.open(path).convert("RGBA")


def sample_frames(first: int, last: int) -> list[int]:
    if FRAME_COUNT == 1:
        return [first]
    return [
        round(first + (last - first) * index / (FRAME_COUNT - 1))
        for index in range(FRAME_COUNT)
    ]


def center_on_canvas(
    image: Image.Image, size: tuple[int, int], y_offset: int = 0
) -> Image.Image:
    canvas = Image.new("RGBA", size, (0, 0, 0, 0))
    x = (size[0] - image.width) // 2
    canvas.alpha_composite(image, (x, y_offset))
    return canvas


def rotate_body(
    image: Image.Image, angle: int, pivot: tuple[int, int]
) -> Image.Image:
    # Phaser 的角度在屏幕坐标系中顺时针增加；Pillow 的正角度是逆时针。
    return image.rotate(
        -angle,
        resample=Image.Resampling.BICUBIC,
        expand=False,
        center=pivot,
    )


def compose_layers(paths: list[Path], size: tuple[int, int]) -> Image.Image:
    canvas = Image.new("RGBA", size, (0, 0, 0, 0))
    for path in paths:
        if path.exists():
            canvas.alpha_composite(center_on_canvas(rgba(path), size))
    return canvas


def write_tower(
    slug: str,
    source_dir: Path,
    base_file: str,
    source_frames: dict[str, list[int]],
    body_builder,
    pivot: tuple[int, int],
    note: str,
    base_offset_y: int = 0,
    source_angle_deg: int = 0,
) -> None:
    output_dir = OUTPUT_ROOT / slug
    if output_dir.exists():
        shutil.rmtree(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    base = rgba(source_dir / base_file)
    first_body = body_builder(source_frames["front"][0], "front")
    canvas_size = (
        max(base.width, first_body.width),
        max(base.height, first_body.height),
    )
    center_on_canvas(base, canvas_size, base_offset_y).save(output_dir / "base.png")

    frame_indices = {
        side: sample_frames(frames[0], frames[-1])
        for side, frames in source_frames.items()
    }
    for direction, angle, side in DIRECTIONS:
        indices = frame_indices[side]
        for output_index, source_index in enumerate(indices, start=1):
            body = body_builder(source_index, side)
            rotated = rotate_body(
                center_on_canvas(body, canvas_size),
                angle - source_angle_deg,
                pivot,
            )
            rotated.save(
                output_dir / f"body-{direction}-{output_index:04d}.png",
                optimize=True,
            )

    icon = center_on_canvas(base, canvas_size, base_offset_y)
    icon.alpha_composite(
        center_on_canvas(body_builder(source_frames["front"][0], "front"), canvas_size)
    )
    bbox = icon.getchannel("A").getbbox()
    if bbox:
        icon = icon.crop(bbox)
    icon.thumbnail((112, 112), Image.Resampling.LANCZOS)
    icon_canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    icon_canvas.alpha_composite(
        icon, ((128 - icon.width) // 2, (128 - icon.height) // 2)
    )
    icon_canvas.save(output_dir / "icon.png", optimize=True)

    metadata = {
        "source": str(source_dir),
        "frameCount": FRAME_COUNT,
        "directions": [item[0] for item in DIRECTIONS],
        "baseOffsetY": base_offset_y,
        "sourceAngleDeg": source_angle_deg,
        "note": note,
    }
    (output_dir / "pipeline-meta.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def build_arcane(frame: int, side: str) -> Image.Image:
    source_dir = SOURCE_ROOT / "go_towers_arcane_wizard"
    source_frame = frame if side == "front" else frame + 42
    return compose_layers(
        [
            source_dir
            / f"arcane_wizard_tower_lvl1_tower_layer{i}_{source_frame:04d}.png"
            for i in range(2, 6)
        ],
        (224, 332),
    )


def build_elven(frame: int, side: str) -> Image.Image:
    source_dir = SOURCE_ROOT / "go_towers_elven_stargazers"
    source_frame = frame if side == "front" else frame + 29
    return rgba(
        source_dir / f"elven_stargazers_tower_lvl1_elf_{source_frame:04d}.png"
    )


def build_ray(frame: int, side: str) -> Image.Image:
    source_dir = SOURCE_ROOT / "go_towers_ray"
    source_frame = frame if side == "front" else frame + 80
    return rgba(source_dir / f"channeler_tower_lvl1_mage_{source_frame:04d}.png")


target = sys.argv[1] if len(sys.argv) > 1 else "all"
if target not in {"all", "stargazer", "arcane", "channeler"}:
    raise SystemExit(f"未知塔资源目标: {target}")

if target in {"all", "stargazer"}:
    write_tower(
        "stargazer-lvl1",
        SOURCE_ROOT / "go_towers_elven_stargazers",
        "elven_stargazers_tower_build.png",
        {"front": list(range(2, 30)), "back": list(range(2, 30))},
        build_elven,
        (100, 84),
        "提取精灵观星者塔基与正/背面施法动作，镜像补齐八方向",
        0,
    )
if target in {"all", "arcane"}:
    write_tower(
        "arcane-lvl1",
        SOURCE_ROOT / "go_towers_arcane_wizard",
        "arcane_wizard_tower_build.png",
        {"front": list(range(3, 45)), "back": list(range(3, 45))},
        build_arcane,
        (112, 138),
        "提取奥术法师塔基与五层施法动作，重组为八方向实验室资源",
        90,
    )
if target in {"all", "channeler"}:
    write_tower(
        "channeler-lvl1",
        SOURCE_ROOT / "go_towers_ray",
        "channeler_tower_build.png",
        {"front": list(range(49, 81)), "back": list(range(49, 81))},
        build_ray,
        (102, 96),
        "提取诡术魔导师塔基与正/背面施法动作，镜像补齐八方向",
        65,
    )
