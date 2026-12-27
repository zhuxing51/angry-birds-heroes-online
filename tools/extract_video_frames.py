"""Extract timestamped frames from the local Bilibili DASH streams with headless Edge."""
import base64
import json
import pathlib
import subprocess
import sys
import time
import urllib.request

import websocket


ROOT = pathlib.Path(__file__).resolve().parents[1]
RESEARCH = ROOT / ".research"
EDGE = pathlib.Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
PORT = 9223


def wait_for_devtools() -> list[dict]:
    for _ in range(80):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json", timeout=2) as response:
                tabs = json.load(response)
            if tabs:
                return tabs
        except Exception:
            time.sleep(0.25)
    raise RuntimeError("Edge DevTools did not start")


def main() -> None:
    name = sys.argv[1] if len(sys.argv) > 1 else "second"
    step = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
    output = RESEARCH / f"frames-{name}"
    output.mkdir(parents=True, exist_ok=True)
    profile = RESEARCH / f"edge-profile-{name}"
    url = (
        (RESEARCH / "video_probe.html").as_uri()
        + f"?src={name}-video.mp4&t=0"
    )
    flags = [
        str(EDGE),
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--hide-scrollbars",
        "--mute-audio",
        "--autoplay-policy=no-user-gesture-required",
        f"--remote-debugging-port={PORT}",
        "--remote-allow-origins=*",
        f"--user-data-dir={profile}",
        "--window-size=1280,720",
        url,
    ]
    process = subprocess.Popen(flags, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        tabs = wait_for_devtools()
        tab = next((item for item in tabs if item.get("type") == "page"), tabs[0])
        ws = websocket.create_connection(tab["webSocketDebuggerUrl"], timeout=30)
        seq = 0

        def call(method: str, params: dict | None = None, timeout: float = 30) -> dict:
            nonlocal seq
            seq += 1
            ws.send(json.dumps({"id": seq, "method": method, "params": params or {}}))
            while True:
                message = json.loads(ws.recv())
                if message.get("id") == seq:
                    if "error" in message:
                        raise RuntimeError(message["error"])
                    return message.get("result", {})

        def evaluate(expression: str, await_promise: bool = False):
            result = call(
                "Runtime.evaluate",
                {
                    "expression": expression,
                    "returnByValue": True,
                    "awaitPromise": await_promise,
                },
            )
            if "exceptionDetails" in result:
                raise RuntimeError(result["exceptionDetails"])
            return result.get("result", {}).get("value")

        for _ in range(100):
            ready = evaluate(
                "(() => { const v = document.getElementById('video'); "
                "return document.readyState === 'complete' && v && v.readyState >= 2 && v.duration > 0; })()"
            )
            if ready:
                break
            time.sleep(0.2)
        else:
            raise RuntimeError("Video never became ready: " + str(evaluate("video.error && video.error.code")))
        duration = evaluate("video.duration")
        width = evaluate("video.videoWidth")
        height = evaluate("video.videoHeight")
        print("video", name, "duration", round(duration, 2), "size", width, height)
        timestamps = [round(t, 2) for t in [i * step for i in range(int(duration / step) + 1)] if t < duration]
        manifest = []
        for index, timestamp in enumerate(timestamps):
            evaluate(
                "new Promise(resolve => { video.currentTime = %s; "
                "if (Math.abs(video.currentTime - %s) < 0.01 && video.readyState >= 2) "
                "setTimeout(resolve, 50); else video.addEventListener('seeked', resolve, {once:true}); })"
                % (timestamp, timestamp),
                await_promise=True,
            )
            shot = call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
            path = output / f"t{index:03d}-{timestamp:06.2f}.png"
            path.write_bytes(base64.b64decode(shot["data"]))
            manifest.append({"index": index, "time": timestamp, "file": path.name})
        (output / "manifest.json").write_text(
            json.dumps(
                {"name": name, "duration": duration, "width": width, "height": height, "frames": manifest},
                ensure_ascii=False,
            ),
            encoding="utf-8",
        )
        print("saved", len(manifest), "frames to", output)
        ws.close()
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()


if __name__ == "__main__":
    main()
