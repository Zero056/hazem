"""
Creates the lightning character's recorded voice for one language.

    node scripts/voice-lines.ts ar > voice-lines.ar.json
    python scripts/make_voice.py voice-lines.ar.json ar ar-EG-ShakirNeural

Each line becomes public/voice/<lang>/<key>.mp3, and public/voice/<lang>/manifest.json
lists the keys so the site knows which lines have a recording. Lines that
already have a file are skipped, so re-running only records what changed.

Requires:  pip install edge-tts   (uses Microsoft's online neural voices)
"""

import asyncio
import json
import pathlib
import sys

import edge_tts

ROOT = pathlib.Path(__file__).resolve().parent.parent


async def main(lines_path: str, lang: str, voice: str, rate: str = "-4%") -> None:
    lines = json.loads(pathlib.Path(lines_path).read_text(encoding="utf-8"))
    out_dir = ROOT / "public" / "voice" / lang
    out_dir.mkdir(parents=True, exist_ok=True)

    wanted = {line["key"] for line in lines}
    # Remove recordings of lines that no longer exist.
    for old in out_dir.glob("*.mp3"):
        if old.stem not in wanted:
            old.unlink()

    todo = [line for line in lines if not (out_dir / f"{line['key']}.mp3").exists()]
    print(f"{len(lines)} lines, {len(todo)} to record with {voice}")

    gate = asyncio.Semaphore(6)
    failed: list[str] = []

    async def record(line: dict) -> None:
        async with gate:
            target = out_dir / f"{line['key']}.mp3"
            for attempt in range(3):
                try:
                    await edge_tts.Communicate(line["text"], voice, rate=rate).save(str(target))
                    return
                except Exception as error:  # network hiccups: retry
                    if attempt == 2:
                        failed.append(line["key"])
                        print("failed:", line["key"], error)
                    await asyncio.sleep(1.5)

    await asyncio.gather(*(record(line) for line in todo))

    recorded = sorted(p.stem for p in out_dir.glob("*.mp3") if p.stat().st_size > 0)
    (out_dir / "manifest.json").write_text(json.dumps({"voice": voice, "keys": recorded}), encoding="utf-8")
    print(f"done: {len(recorded)} recordings, {len(failed)} failed")


if __name__ == "__main__":
    asyncio.run(main(*sys.argv[1:4]))
