"""Copy the supplied reference sheets and crop the 30 hand-written class cards."""
from pathlib import Path
from shutil import copyfile

from PIL import Image, ImageEnhance


ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOT = Path(r"C:\Users\1\.dsh\attachments\v1\objects")
SHEETS = {
    "boards": SOURCE_ROOT / "18" / "18421cd5030c250dda90acff9c91f760b211ca717e708c369c31f90ff1e4dc42",
    "red": SOURCE_ROOT / "85" / "85027fd76bce75a707b1368e991f1be4c62c6c5a7b4256b70b9aa4c3c043165a",
    "yellow": SOURCE_ROOT / "99" / "99f197ccfba7a48b5b3f564dfa3d6343a5d42f00055b0292d43961468c13c71c",
    "white": SOURCE_ROOT / "f1" / "f19f801e72b7ee4a8fa4562f85d48ec4d7b7c4e9e74a552e185721fdd30483c6",
    "black": SOURCE_ROOT / "b0" / "b0767746db1a8eeb0fcfec5a0af3614d9649ee69b28abbbb2b1605ae52c1d5c6",
    "blue": SOURCE_ROOT / "d3" / "d36050d8d39e5f9335f95f26182e2ea3190e3164dac8343dbfcf58d9a1ff6df8",
}
CLASS_IDS = {
    "red": ["red_stone", "red_paladin", "red_samurai", "red_guardian", "red_avenger", "red_knight"],
    "yellow": ["yellow_thunder", "yellow_mage", "yellow_illusionist", "yellow_raptor", "yellow_rain", "yellow_wizard"],
    "white": ["white_druid", "white_priest", "white_witch", "white_lady", "white_poet", "white_oracle"],
    "black": ["black_captain", "black_yeti", "black_pirate", "black_berserker", "black_seadog", "black_gunner"],
    "blue": ["blue_hider", "blue_liar", "blue_treasure", "blue_spy", "blue_rogue", "blue_sharpshooter"],
}
PHOTO_BOXES = [
    (65, 55, 462, 618),
    (436, 55, 838, 622),
    (807, 55, 1212, 622),
    (58, 605, 462, 1280),
    (431, 605, 840, 1280),
    (810, 605, 1220, 1280),
]
BIRD_PHOTO_BOXES = [
    (20, 90, 430, 642),
    (410, 90, 810, 652),
    (785, 90, 1180, 652),
    (20, 620, 430, 1280),
    (410, 615, 815, 1280),
    (805, 620, 1260, 1280),
]


def main() -> None:
    out = ROOT / "assets" / "photos"
    (out / "sheets").mkdir(parents=True, exist_ok=True)
    (out / "boards").mkdir(exist_ok=True)
    for color, path in SHEETS.items():
        destination = out / "sheets" / f"{color}.jpg"
        if destination.exists():
            destination.chmod(0o666)
        copyfile(path, destination)
    for color, ids in CLASS_IDS.items():
        image = ImageEnhance.Contrast(Image.open(SHEETS[color]).convert("RGB")).enhance(1.18)
        for index, class_id in enumerate(ids):
            crop = image.crop(PHOTO_BOXES[index])
            crop.thumbnail((520, 740), Image.Resampling.LANCZOS)
            crop.save(out / f"{class_id}.jpg", quality=86, optimize=True)
    boards = Image.open(SHEETS["boards"]).convert("RGB")
    bird_names = ["black", "red", "sling", "white", "yellow", "blue"]
    for index, name in enumerate(bird_names):
        crop = ImageEnhance.Contrast(boards.crop(BIRD_PHOTO_BOXES[index])).enhance(1.1)
        crop.thumbnail((560, 780), Image.Resampling.LANCZOS)
        crop.save(out / "boards" / f"{name}.jpg", quality=86, optimize=True)
    print("photos written to", out)


if __name__ == "__main__":
    main()
