"""Generate the participant-name announcement using the project's narration voice.

Run from the project folder with:
    python tools/make_participant_names.py

Requires the `edge-tts` package and an internet connection to Microsoft's
Edge speech service. The generated MP3 is saved separately from rules narration.
"""
import asyncio
from pathlib import Path

import edge_tts


VOICE = "en-US-GuyNeural"  # Same voice as tools/make_narration.py
RATE = "+5%"
PITCH = "+1Hz"
NAMES = [
    "Jocelyn",
    "Andrea",
    "Roselyn",
    "Jerson",
    "Aris",
    "Leo Jay",
    "Rainier",
    "Enzo",
    "Renzo",
    "Christian",
    "Patrick",
    "Renan",
    "Kenny",
    "James",
    "Edgie",
    "Jan",
]


async def main():
    root = Path(__file__).resolve().parent.parent
    output = root / "audio" / "announcements" / "participant-names.mp3"
    output.parent.mkdir(parents=True, exist_ok=True)

    # Periods give the narrator a short pause between announced names.
    text = ". ".join(NAMES) + "."
    await edge_tts.Communicate(
        text,
        VOICE,
        rate=RATE,
        pitch=PITCH,
    ).save(str(output))
    print(f"Saved {output}")


if __name__ == "__main__":
    asyncio.run(main())
