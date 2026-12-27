"""Transcribe the two source videos locally as a cross-check for burned-in subtitles."""
import json
import os
import pathlib
import sys

os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

from faster_whisper import WhisperModel


ROOT = pathlib.Path(__file__).resolve().parents[1]
RESEARCH = ROOT / ".research"


def main() -> None:
    model_name = sys.argv[1] if len(sys.argv) > 1 else "small"
    model = WhisperModel(
        model_name,
        device="cpu",
        compute_type="int8",
        download_root=str(RESEARCH / "models"),
        cpu_threads=8,
        local_files_only=False,
    )
    prompt = (
        "以下是《愤怒的小鸟英雄传》自制桌游的规则讲解，涉及蓄力、怒气、减益、驱散、眩晕、"
        "嘲讽、易伤、反伤、护卫、冰霜、攻击力、生命值、护盾、净化、主目标和全体。"
    )
    for name in ("first", "second"):
        print("transcribing", name, flush=True)
        segments, info = model.transcribe(
            str(RESEARCH / f"{name}.m4a"),
            language="zh",
            beam_size=5,
            vad_filter=True,
            initial_prompt=prompt,
        )
        rows = []
        for segment in segments:
            rows.append(
                {
                    "start": round(segment.start, 2),
                    "end": round(segment.end, 2),
                    "text": segment.text.strip(),
                }
            )
        (RESEARCH / f"transcript-{name}.json").write_text(
            json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        (RESEARCH / f"transcript-{name}.txt").write_text(
            "\n".join(f"[{row['start']:.2f}-{row['end']:.2f}] {row['text']}" for row in rows),
            encoding="utf-8",
        )
        print("done", name, len(rows), "segments", flush=True)


if __name__ == "__main__":
    main()
