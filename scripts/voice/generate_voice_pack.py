"""Generate the offline pack with Python 3.10+, edge-tts and ffmpeg (or imageio-ffmpeg).

    python -m pip install edge-tts imageio-ffmpeg
    python scripts/voice/generate_voice_pack.py [--force]
    python scripts/voice/generate_voice_pack.py --check   # offline, read only
"""
import argparse
import asyncio
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/assets/voice"
MANIFEST = ROOT / "src/data/voiceManifest.ts"
MAX_BYTES = 5_500_000


def read_manifest():
    source = MANIFEST.read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(source.split("const script =", 1)[1].lstrip())
    clips = {}
    for owner, profile in data["heroines"].items():
        if set(profile["lines"]) != {"greet", "encourage", "date", "act3", "cheer", "confess"}:
            raise ValueError(f"Invalid cue list for {owner}")
        for cue, text in profile["lines"].items():
            clips[f"{owner}_{cue}"] = profile["voice"], profile["rate"], text, "Female"
    for cue, (voice, rate, text) in data["announcer"].items():
        clips[cue] = voice, rate, text, "Male"
    if len(data["heroines"]) != 5 or len(clips) != 42:
        raise ValueError("Expected five heroines and 42 unique voice clips")
    for key, (_, _, text, _) in clips.items():
        if not re.fullmatch("[a-z0-9_]+", key) or not text.strip():
            raise ValueError(f"Invalid clip: {key}")
    return clips


def ffmpeg_path():
    binary = shutil.which("ffmpeg")
    if binary:
        return binary
    try:
        import imageio_ffmpeg
    except ImportError:
        raise RuntimeError("Install ffmpeg or run python -m pip install imageio-ffmpeg") from None
    return imageio_ffmpeg.get_ffmpeg_exe()


def select_voices(clips, available):
    # Reserve listed voices before substituting, to keep the five roles distinct
    # whenever the provider has enough Mandarin voices.
    chosen = {name: name for name, *_ in clips.values() if name in available}
    for preferred, _, _, gender in clips.values():
        if preferred in chosen:
            continue
        fallback = "zh-CN-XiaoxiaoNeural" if gender == "Female" else "zh-CN-YunxiNeural"
        options = [name for name, sex in available.items() if sex == gender]
        if not options:
            raise RuntimeError(f"No Mandarin {gender} voices available")
        chosen[preferred] = min(options, key=lambda name: (name in chosen.values(), name != fallback, name))
        print(f"Unavailable: {preferred} -> {chosen[preferred]}")
    return chosen


async def generate(clips, force):
    todo = [key for key in clips if force or not (OUT / f"{key}.mp3").is_file()
            or not (OUT / f"{key}.mp3").stat().st_size]
    if not todo:
        return
    import edge_tts
    ffmpeg = ffmpeg_path()
    available = {v["ShortName"]: v["Gender"] for v in await edge_tts.list_voices()
                 if v["Locale"] == "zh-CN"}
    voices = select_voices(clips, available)
    OUT.mkdir(parents=True, exist_ok=True)
    # Replace only after successful synthesis and encoding, even with --force.
    with tempfile.TemporaryDirectory(dir=OUT) as work:
        raw = Path(work) / "speech.mp3"
        encoded = Path(work) / "normalized.mp3"
        for n, key in enumerate(todo, 1):
            preferred, rate, text, _ = clips[key]
            voice = voices[preferred]
            print(f"[{n:02}/{len(todo)}] {key} ({voice})", flush=True)
            await edge_tts.Communicate(text, voice, rate=rate).save(str(raw))
            subprocess.run([ffmpeg, "-nostdin", "-loglevel", "error", "-xerror", "-y",
                            "-i", str(raw), "-af", "loudnorm=I=-16:TP=-1.5:LRA=7",
                            "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "40k",
                            str(encoded)], check=True)
            if not encoded.stat().st_size:
                raise RuntimeError(f"Empty output for {key}")
            encoded.replace(OUT / f"{key}.mp3")


def check(clips):
    expected = {f"{key}.mp3" for key in clips}
    files = {p.name: p for p in OUT.glob("*.mp3") if p.is_file()}
    missing = sorted(expected - files.keys())
    extra = sorted(files.keys() - expected)
    total = sum(p.stat().st_size for p in files.values())
    invalid = []
    if files:
        ffmpeg = ffmpeg_path()
        for name, path in files.items():
            result = subprocess.run([ffmpeg, "-nostdin", "-loglevel", "error", "-xerror",
                                     "-i", str(path), "-f", "null", "-"], capture_output=True)
            if result.returncode:
                invalid.append(name)
    for label, names in (("Missing", missing), ("Unexpected", extra), ("Invalid", invalid)):
        if names:
            print(f"{label}: {', '.join(names)}")
    print(f"{len(expected & files.keys())}/{len(expected)} clips, {total / 1_000_000:.3f} MB "
          f"(limit {MAX_BYTES / 1_000_000:.1f} MB)")
    return not (missing or extra or invalid) and total <= MAX_BYTES


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--check", action="store_true", help="Check pack without synthesis or network")
    options.add_argument("--force", action="store_true", help="Replace all existing clips")
    args = parser.parse_args()
    clips = read_manifest()
    if not args.check:
        asyncio.run(generate(clips, args.force))
    return 0 if check(clips) else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        sys.exit(f"Voice pack failed: {error}. Existing clips retained. Resume by running again.")
