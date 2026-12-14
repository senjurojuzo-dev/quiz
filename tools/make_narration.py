"""
Makes the narration MP3s for the rules slides.

Run from the quizgame folder:
    pip install edge-tts
    python tools/make_narration.py

It reads the rules from js/config.js, creates one MP3 per sentence in
audio/narration/, and writes js/narration-manifest.js so the game knows what to play.
Run it again any time you change the rules or the voice settings.
"""
import asyncio, json, re, sys
from pathlib import Path

# ======================= CHANGE THESE =======================
VOICE = "en-US-GuyNeural"           # game-show host: en-US-GuyNeural or en-US-BrianNeural
                                    # lawyer: en-US-ChristopherNeural or en-GB-RyanNeural
                                    # Filipino male: fil-PH-AngeloNeural  (list all: edge-tts --list-voices)
RATE = "+5%"                        # faster = more energy. Try -8% .. +10%
PITCH = "+1Hz"                      # higher = more excited. Try -3Hz .. +4Hz
READ_TITLES = False                 # False = skip "Section one. Game Overview." and read only the rules

WELCOME = ""   # opening line before section 1. Empty = none

# Host lines spoken before / after the rules of each section. Number = section (1, 2, 3, 4).
# Write them the way a host would talk. ! and ? and commas change how the voice sounds.
INTROS = {}   # e.g. {2: ["First up, how we choose our players!"]}. Empty = none
OUTROS = {}   # e.g. {4: ["Good luck, everyone!"]}. Empty = none

# Tagalog phrases are read by a Filipino voice so they don't get an English accent.
# Add any other Tagalog phrase here exactly as it appears in your text (capitals don't matter).
TAGALOG_VOICE = "fil-PH-AngeloNeural"   # male. Female option: fil-PH-BlessicaNeural
TAGALOG_PHRASES = ["May Alam Ka Ba", "Baka May Pera Ka Na", "Kamay sa Baba"]

# Game-master wording. The voice reads the RIGHT side instead of the rule text; the screen is not changed.
# Left side must match the rule sentence exactly (run with --dry-run to see the exact sentences).
# Set HOST_STYLE_ON = False to read the rules word for word.
HOST_STYLE_ON = True
HOST_STYLE = {
    # Section 1
    "A general knowledge game inspired by Are You Smarter Than a Grade 6 Student?":
        "It's a general knowledge game, inspired by Are You Smarter Than a Grade 6 Student?",
    "Participants compete in head-to-head matches with increasing difficulty.":
        "You'll face off, head to head, and the questions get tougher every round!",
    "Their cash pot doubles as they advance, and the final winner may take home 16,000 pesos or risk half of it for a chance to win the 25,000 pesos Grand Jackpot.":
        "Your cash pot doubles as you advance! And the final winner can take home 16,000 pesos... or risk half of it, for a shot at the 25,000 peso Grand Jackpot!",
    # Section 2
    "Enter all 32 participants’ names into the Wheel of Names.":
        "All 32 players' names go into the Wheel of Names!",
    "Spin the wheel twice to randomly select two opponents.":
        "We spin the wheel twice, to pick two opponents at random!",
    "Remove each selected name from the wheel for the remainder of that round.":
        "Each name we pick comes off the wheel, until the round is over.",
    "Only winners advance and are entered into the wheel for the next round.":
        "Only the winners move on, and go back on the wheel for the next round!",
    "Repeat until the two finalists remain.":
        "We keep going, until only two finalists are left!",
    # Section 3
    "Both players must stand in their designated positions facing the game master.":
        "Both players, stand in your positions, facing me, the game master!",
    "Before every question, keep hands at their sides: Kamay sa Baba.":
        "Before every question, hands at your sides! Kamay sa Baba!",
    "Listen to the entire question.":
        "Listen to the whole question!",
    "Players may press the buzzer only after the game master gives the GO signal.":
        "You may press the buzzer, only after I say... Go!",
    "The first player to press the buzzer, as recognized by the game master, has five seconds to answer.":
        "First to buzz, as I recognize you, gets five seconds to answer!",
    "The first answer is final.":
        "And your first answer is final!",
    "A correct answer wins the match.":
        "A correct answer wins the match!",
    "If the answer is incorrect or the time expires, the opponent has five seconds to steal.":
        "Wrong answer, or time runs out? Your opponent has five seconds to steal!",
    "If both players fail to answer correctly, a replacement question will be given.":
        "If both of you miss, we go to a replacement question!",
    "An early buzzer press forfeits the first answering opportunity to the opponent.":
        "Buzz too early, and you lose your chance to answer first!",
    "If simultaneous presses cannot be resolved, a replacement question will be given.":
        "And if I can't tell who buzzed first, it's a replacement question!",
    # Section 4
    "No coaching, audience assistance, mobile phones or other personal electronic devices during a match.":
        "No coaching, no help from the audience, and no phones or gadgets during a match!",
    "Only the recognized player may answer.":
        "Only the player I recognize may answer!",
    "The game master’s decision is final.":
        "And the game master's decision... is final!",
}

PAUSE_MS = {"join": 40, "welcome": 800, "intro": 500, "title": 700, "rule": 200, "outro": 600}   # silence after each kind of line

# Fix words the voice mispronounces by spelling them how they SOUND.
RESPELL = {
    "Kamay sa Baba": "Kamay sa Ba-ba",   # makes both "ba" clear. Try other spellings with --say (see bottom of file)
}
# ============================================================

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "js" / "config.js"
OUT_DIR = ROOT / "audio" / "narration"
MANIFEST = ROOT / "js" / "narration-manifest.js"

ROMAN = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10}
WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]


def read_rules():
    src = CONFIG.read_text(encoding="utf-8")
    pairs = re.findall(r'title:\s*("(?:[^"\\]|\\.)*"),\s*text:\s*("(?:[^"\\]|\\.)*")', src)
    if not pairs:
        sys.exit("Could not find any rules in js/config.js")
    groups = []  # same grouping the game uses: consecutive rules with the same title
    for t, x in pairs:
        title, text = json.loads(t), json.loads(x)
        if groups and groups[-1]["title"] == title:
            groups[-1]["items"].append(text)
        else:
            groups.append({"title": title, "items": [text]})
    return groups


def spoken_title(title):
    m = re.match(r"^([IVX]+)\.\s*(.*)$", title)
    if m and m.group(1) in ROMAN:
        n = ROMAN[m.group(1)]
        rest = re.sub(r"\s*\|\s*", ", ", m.group(2))
        return f"Section {WORDS[n]}. {rest}."
    return re.sub(r"\s*\|\s*", ", ", title) + "."


def spoken_rule(text):
    text = re.sub(r"^\d+\.\s+", "", text)                    # "1. " marker
    text = re.sub(r"₱\s?([\d,]+)", r"\1 pesos", text)        # ₱16,000 -> 16,000 pesos
    text = re.sub(r"\(\d+\)", "", text)                      # "five (5) seconds" -> "five seconds"
    text = re.sub(r"[“”]", "", text)
    return re.sub(r"\s+", " ", text).strip()


def respell(text):
    for word, sound in RESPELL.items():
        text = text.replace(word, sound)
    return text


def split_sentences(text):
    parts = re.findall(r'[^.!?]+[.!?]+["\')\]]*|[^.!?]+$', text) or [text]
    return [p.strip() for p in parts if p.strip()]


def split_languages(text, kind):
    """Cuts a sentence into English and Tagalog pieces, each with the voice that should read it."""
    phrases = sorted(TAGALOG_PHRASES, key=len, reverse=True)
    pattern = re.compile("(" + "|".join(re.escape(p) for p in phrases) + r")([.!?,]*)", re.I) if phrases else None
    pieces, pos = [], 0
    if pattern:
        for m in pattern.finditer(text):
            if m.start() > pos:
                pieces.append((text[pos:m.start()], VOICE))
            pieces.append((m.group(0), TAGALOG_VOICE))
            pos = m.end()
    pieces.append((text[pos:], VOICE))
    pieces = [(t.strip(), v) for t, v in pieces if re.search(r"\w", t)]
    return [{"text": t, "voice": v, "kind": kind if i == len(pieces) - 1 else "join"}
            for i, (t, v) in enumerate(pieces)]


used_style = set()


def build_plan(groups):
    """Returns a list (per section) of segments: {text, kind}."""
    plan = []
    used_style.clear()
    for si, g in enumerate(groups):
        segs = []
        if si == 0 and WELCOME:
            segs += split_languages(WELCOME, "welcome")
        for line in INTROS.get(si + 1, []):
            segs += split_languages(line, "intro")
        if READ_TITLES:
            segs += split_languages(spoken_title(g["title"]), "title")
        for item in g["items"]:
            for s in split_sentences(spoken_rule(item)):
                if HOST_STYLE_ON and s in HOST_STYLE:
                    used_style.add(s)
                    s = HOST_STYLE[s]
                segs += split_languages(s, "rule")
        for line in OUTROS.get(si + 1, []):
            segs += split_languages(line, "outro")
        plan.append(segs)
    return plan


async def synth(text, path, voice):
    import edge_tts
    for attempt in range(3):
        try:
            await edge_tts.Communicate(respell(text), voice, rate=RATE, pitch=PITCH).save(str(path))
            return
        except Exception as err:
            if attempt == 2:
                raise
            print(f"   retrying ({err})")
            await asyncio.sleep(2)


async def main(dry):
    plan = build_plan(read_rules())
    if HOST_STYLE_ON:
        missing = [k for k in HOST_STYLE if k not in used_style]
        if missing:
            print(f"Note: {len(missing)} HOST_STYLE line(s) did not match the current rules and were ignored (rules changed?):")
            for k in missing:
                print("  -", k[:70])
    if dry:
        for si, segs in enumerate(plan, 1):
            print(f"\n--- Section {si} ---")
            for s in segs:
                print(f"[{s['kind']}|{s['voice'].split('-')[0]}] {s['text']}")
        return

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("*.mp3"):
        old.unlink()
    manifest = []
    for si, segs in enumerate(plan, 1):
        section = []
        for pi, s in enumerate(segs):
            name = f"s{si}_{pi}.mp3"
            print(f"Section {si}, line {pi + 1}/{len(segs)}: {s['text'][:60]}")
            await synth(s["text"], OUT_DIR / name, s["voice"])
            section.append({"file": f"audio/narration/{name}", "pause": PAUSE_MS[s["kind"]]})
        manifest.append(section)
    MANIFEST.write_text(
        "// Generated by tools/make_narration.py - do not edit by hand.\n"
        "window.NARRATION = " + json.dumps({"voice": VOICE, "tagalog_voice": TAGALOG_VOICE, "sections": manifest}, indent=2) + ";\n",
        encoding="utf-8")
    print(f"\nDone. {sum(len(s) for s in manifest)} audio files in audio/narration/")


async def say(text, voice):
    """Quick pronunciation test: makes ONE clip and plays it (Mac)."""
    import subprocess
    path = ROOT / "tools" / "test.mp3"
    await synth(text, path, voice)
    print("Saved", path)
    subprocess.run(["afplay", str(path)])


if __name__ == "__main__":
    args = sys.argv
    if "--say" in args:
        # python3 tools/make_narration.py --say "Kamay sa Ba-ba!" [--voice fil-PH-AngeloNeural]
        text = args[args.index("--say") + 1]
        voice = args[args.index("--voice") + 1] if "--voice" in args else TAGALOG_VOICE
        asyncio.run(say(text, voice))
    else:
        asyncio.run(main("--dry-run" in args))
