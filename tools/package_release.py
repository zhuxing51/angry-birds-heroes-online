"""Package the web game (source, offline single file, docs, previews, tests) into a clean ZIP."""
from __future__ import annotations

import hashlib
import shutil
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
WORKSPACE = ROOT.parent
ZIP_PATH = WORKSPACE / "愤怒的小鸟英雄传-网页游戏.zip"
ROOT_SINGLE_FILE = WORKSPACE / "愤怒的小鸟英雄传.html"
PREFIX = "愤怒的小鸟英雄传"

EXCLUDED_NAMES = {".research", "__pycache__", ".DS_Store", "Thumbs.db"}
KEEP_PREVIEWS = {
    "home.png",
    "home-full.png",
    "draft.png",
    "battle.png",
    "rules.png",
    "codex.png",
    "card-detail.png",
    "birds.png",
    "ult.png",
    "allocation.png",
    "result.png",
    "mobile-home.png",
    "mobile-draft.png",
    "mobile-battle.png",
    "hotseat-pass.png",
    "bracket-rule.png",
    "bracket-card.png",
    "inspect.png",
    "battle-fx.png",
    "status-fx.png",
    "status-detail.png",
    "revive-countdown.png",
    "dot-flag.png",
    "flag-target.png",
    "yellow-ult-targets.png",
    "blue-ult-targets.png",
    "damage-order.png",
    "protective-taunt.png",
    "charge-preview.png",
    "status-icons.png",
    "damage-scale.png",
    "ultimate-red.png",
    "ultimate-yellow.png",
    "ultimate-white.png",
    "ultimate-black.png",
    "ultimate-blue.png",
    "witch-rage-leech.png",
    "link-visible.png",
    "link-network.png",
    "fx-counter.png",
    "fx-reflect.png",
    "fx-follow-up.png",
    "sharpshooter-all-allocation.png",
    "seadog-pursuit-buff.png",
    "seadog-pursuit.png",
    "class-rage-fx-sheet.png",
    "online-room.png",
    "online-host.png",
    "online-guest-mobile.png",
    "online-result-host.png",
    "online-guest-landscape.png",
    "landscape-battle.png",
    "landscape-targeting.png",
    "landscape-ultimate-choice.png",
    "balance-editor.png",
    "rules-concise.png",
    "dev-diary.png",
    "balance-history.png",
    "codex-sharpshooter-synced.png",
    "mobile-result-landscape.png",
    "mobile-result-forced-landscape.png",
    "mobile-pass-landscape.png",
    "mobile-pass-portrait.png",
    "ult-preview-low-rage.png",
    "ult-preview-mobile-landscape.png",
    "portrait-landscape-tip.png",
}


def included_files() -> list[Path]:
    files: list[Path] = []
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT)
        if any(part in EXCLUDED_NAMES for part in rel.parts):
            continue
        if rel.parts[0] == "preview" and path.name not in KEEP_PREVIEWS:
            continue
        files.append(path)
    return files


def main() -> None:
    standalone = ROOT / "愤怒的小鸟英雄传-离线版.html"
    if not standalone.exists():
        raise SystemExit("请先运行 node tools/build_standalone.js 生成离线单文件")
    shutil.copyfile(standalone, ROOT_SINGLE_FILE)

    files = included_files()
    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=8) as archive:
        for path in files:
            rel = path.relative_to(ROOT).as_posix()
            archive.write(path, f"{PREFIX}/{rel}")
        # extra top-level convenience copy of the offline game inside the archive
        archive.write(standalone, f"{PREFIX}/{PREFIX}.html")

    with zipfile.ZipFile(ZIP_PATH) as archive:
        bad = archive.testzip()
        if bad:
            raise SystemExit(f"ZIP 校验失败：{bad}")
        names = archive.namelist()
    digest = hashlib.sha256(ZIP_PATH.read_bytes()).hexdigest()[:16]
    print(f"已打包 {ZIP_PATH.name}：{len(names)} 个文件，{ZIP_PATH.stat().st_size / 1024 / 1024:.2f} MB，sha256 前缀 {digest}")
    print(f"快捷单文件：{ROOT_SINGLE_FILE.name}（{ROOT_SINGLE_FILE.stat().st_size / 1024 / 1024:.2f} MB）")
    print("包含：")
    for floor in sorted({name.split("/")[1] for name in names if name.count("/") >= 1}):
        print("  -", floor)


if __name__ == "__main__":
    main()
