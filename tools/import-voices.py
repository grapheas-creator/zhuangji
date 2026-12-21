"""Import the mixed WAV-source voice release without re-encoding its Ogg/FLAC files."""
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile

DEST = Path(__file__).resolve().parents[1] / "wc/assets/voice"


def location(source):
    """Group small clips for the downloader. Match speech by scene, speaker and caption."""
    if source.startswith("TUT_SCRIPT."):
        return "guide", "guide:" + source.split(".", 1)[1]
    if source.startswith("CHAT_SCENES."):
        scene = source.split(".")[1]
        return ("opening" if scene == "chat_chenmo_d1" else "chenmo"), "chat:" + scene
    street = re.fullmatch(r"WCScreening\.(street_[a-z]+_(?:before|after))\.lines\[\d+\]", source)
    if street:
        return "street", "plot:" + street[1]
    people = re.fullmatch(r"WCPeople\.(people_[a-z]+_(?:before|after))\.lines\[\d+\]", source)
    if people:
        # Keep each story arc separate so replacing one line on mobile only
        # invalidates its own download. The independent shop has its own pack.
        chapter = people[1].split("_")[1]
        bank = {
            "seat": "cafe", "album": "cafe", "window": "cafe",
            "pencil": "mojie", "proof": "mojie", "lamp": "mojie",
            "needle": "mogu", "studio": "mogu", "encore": "mogu",
            "lesson": "lesson", "backup": "lesson", "credits": "lesson",
            "drawer": "dad", "tape": "dad", "handle": "dad", "mini": "mini",
        }[chapter]
        return bank, "plot:" + people[1]
    if source.startswith("PLOT_EVENTS."):
        scene = source.split(".")[1]
        pack = {"opening": "opening", "robberyCase": "case", "policeCaseVisit": "case",
                "mojie2": "gpu", "mojie27": "mojie", "chenmoPickup": "chenmo"}[scene]
        return pack, "plot:" + scene
    group = source.split(".")[0]
    if group == "g5":
        return "mogu", ("after:" if source.endswith(".after") else "order:") + group
    if group in ("c1d1", "c3d1"):
        kind = "after:" if source.endswith(".after") else "order:"
        return ("opening" if group == "c1d1" else "chenmo"), kind + group
    return {
        "showCase": ("case", "plot:cafe"),
        "showCaseResult": ("case", "plot:case"),
        "playReopen": ("reopen", "plot:reopen"),
        "playVideoStory": ("chenmo", "plot:videoIntro"),
        "ownGpuStory": ("gpu", "plot:mojie2"),
    }[group]


def import_voices(archive):
    packs, entries, seen = {}, [], set()
    with ZipFile(archive) as z:
        index = json.loads(z.read("index.json"))
        clips = index["clips"]
        subtitle_column = index["scriptBuild"] + " 字幕"
        rows = csv.DictReader(io.StringIO(z.read("配音对照.csv").decode("utf-8-sig")))
        for row in rows:
            key = row["台本编号"]
            clip = clips.pop(key)
            name = clip["file"]
            raw = z.read(name)
            fmt = Path(name).suffix[1:]
            signature = {"flac": b"fLaC", "ogg": b"OggS"}[fmt]
            if (not re.fullmatch("[A-Za-z0-9_]+", key) or name != row["文件路径"]
                    or clip["who"] != row["角色"] or clip["source"] != row["台本来源"]
                    or clip["sha256"] != row["文件 SHA-256"]
                    or len(raw) != clip["bytes"] or not raw.startswith(signature)
                    or hashlib.sha256(raw).hexdigest() != clip["sha256"]
                    or not 0 < clip["playbackGain"] <= 1 or not 0 < clip["durationMs"] < 120000):
                raise ValueError(f"Inconsistent recording: {key}")
            who = clip["who"]
            if who == "旁白":
                continue  # Subtitle only, even when importing a batch containing narration.
            bank, scope = location(clip["source"])
            text = row[subtitle_column]
            if who == "父亲的便笺":
                # The signature stays on the page. Reject the old narrator takes.
                spoken = text.removeprefix("「").removesuffix("」").partition("——")[0]
                if row["音色"] == "Leda" or row["录音清单正文"] != spoken:
                    raise ValueError(f"Check father's voice and unspoken signature: {key}")
            identity = (scope, who, text)
            if not text or identity in seen:
                raise ValueError(f"Ambiguous caption: {identity}")
            seen.add(identity)
            buf = packs.setdefault(bank, bytearray())
            entries.append(dict(id=key, scope=scope, who=who, text=text, bank=bank, at=len(buf),
                                size=len(raw), fmt=fmt, ms=clip["durationMs"], gain=clip["playbackGain"]))
            buf.extend(raw)
    if clips or not entries:
        raise ValueError("Incomplete dialogue table")
    DEST.mkdir(exist_ok=True)
    # The rhythm recordings have their own reviewed source and independent banks.
    # A re-import of the original dialogue must keep them addressable.
    catalog = DEST / "catalog.js"
    imported = len(entries)
    if catalog.exists():
        old = catalog.read_text(encoding="utf-8").split("window.WC_VOICES=", 1)[1]
        ids = {r["id"] for r in entries}
        for row in json.loads(old.strip().removesuffix(";")):
            key = row["id"]
            if not key.startswith("soft_"):
                continue
            identity = row["scope"], row["who"], row["text"]
            bank = row["bank"]
            if (key in ids or identity in seen or not re.fullmatch(r"soft-[a-z0-9-]+", bank)
                    or row["at"] < 0 or row["size"] <= 0
                    or row["at"] + row["size"] > (DEST / (bank + ".bin")).stat().st_size):
                raise ValueError(f"Check rhythm recording before replacing the catalog: {key}")
            ids.add(key)
            seen.add(identity)
            entries.append(row)
    for bank, buf in packs.items():
        (DEST / (bank + ".bin")).write_bytes(buf)
    lines = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in entries)
    catalog.write_text(
        "// Generated by tools/import-voices.py and tools/import-rhythm-voices.py\n"
        "window.WC_VOICES=[\n" + lines + "\n];\n",
        encoding="utf-8")
    print(imported, "lines in", len(packs), "packs,", sum(map(len, packs.values())), "bytes,",
          len(entries) - imported, "rhythm recordings retained")


if __name__ == "__main__":
    import_voices(sys.argv[1])
