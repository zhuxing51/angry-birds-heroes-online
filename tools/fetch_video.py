"""Download the Bilibili audio and a low-bandwidth H.264 stream for rule research."""
import json
import pathlib
import urllib.request


ROOT = pathlib.Path(__file__).resolve().parents[1] / ".research"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 Chrome/124.0 Safari/537.36"
    ),
    "Referer": "https://www.bilibili.com/",
}
ITEMS = [
    ("second", "BV1DaU8zkEoK", 44547835547),
    ("first", "BV1iiCtzeEJu", 44363022668),
]


def download(url: str, target: pathlib.Path) -> None:
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=90) as response:
        with target.open("wb") as handle:
            while chunk := response.read(1024 * 256):
                handle.write(chunk)
    print("saved", target, target.stat().st_size)


def main() -> None:
    ROOT.mkdir(parents=True, exist_ok=True)
    for label, bvid, cid in ITEMS:
        api_url = (
            "https://api.bilibili.com/x/player/playurl"
            f"?bvid={bvid}&cid={cid}&fnval=16&fnver=0&fourk=0&qn=32"
        )
        request = urllib.request.Request(api_url, headers=HEADERS)
        payload = json.load(urllib.request.urlopen(request, timeout=30))["data"]
        dash = payload["dash"]
        print(
            label,
            "videos",
            [
                (item["id"], item["width"], item["height"], item["codecs"], item["bandwidth"])
                for item in dash["video"][:10]
            ],
        )
        audio = max(dash["audio"], key=lambda item: item["bandwidth"])
        download(audio["baseUrl"], ROOT / f"{label}.m4a")
        video_candidates = [
            item
            for item in dash["video"]
            if "avc1" in item.get("codecs", "") and item["height"] <= 480
        ]
        video = min(video_candidates or dash["video"], key=lambda item: item["bandwidth"])
        print(
            "chosen video",
            video["id"],
            video["width"],
            video["height"],
            video["codecs"],
            video["bandwidth"],
        )
        download(video["baseUrl"], ROOT / f"{label}-video.m4s")
        (ROOT / f"{label}-meta.json").write_text(
            json.dumps({"bvid": bvid, "cid": cid}, ensure_ascii=False), encoding="utf-8"
        )


if __name__ == "__main__":
    main()
