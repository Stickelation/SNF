"""Create a portable SNF game and concept gallery. Python standard library only."""
import argparse
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

ROOT = Path(__file__).resolve().parent.parent
CONTENT = (
    "index.html", "portraits.html", "pose-lab.html", "soundcheck.html", "ui/*.js", "ui/*.css",
    "preview/*.js", "preview/*.css", "art/menu/*.png", "art/menu/dial.svg", "art/stage/*.png",
    "art/concepts/*.png", "art/portraits/*.png", "art/portraits/*.js",
    "art/portraits/*.css", "art/portraits/loops/*.gif", "music/menu/*.wav",
    "music/menu/*.mp3", "music/demos/*.mp3", "music/effects/Needle.wav",
    "music/effects/Hits.js", "music/effects/Off-Air.js",
    "art/showcase/Madame-Vox.gif", "art/showcase/Afterglow.png", "art/showcase/Roller-Rink.png",
    "art/showcase/Signature-Poses.png",
    *(f"music/set{i}/*.{ext}" for i in range(1, 7) for ext in ("wav", "mp3", "parts.js"))
)
PLAY = """SATURDAY NIGHT FREQUENCY    /    SIX WEEKS

Play online at https://stickelation.github.io/SNF/ or use this offline copy.
The website and this folder save scores separately in your browser.

Extract the whole SNF folder. Open index.html in a modern desktop browser.
Music is on by default. Some browsers wait for a key or click before playing.

Press Enter and choose Story Mode. Up and Down pick a rival.
Week 1    Dead Air       Hot Mic, Channel Zero, Sign Off
Week 2    Flux           Turnstile, Third Rail, Redline
Week 3    Madame Vox     Velvet Rope, Flashbulb, Encore
Week 4    Roxy Roll      Lace Up, Bank Shot, Overtime
Week 5    Ripjaw         Salt Spray, Cutback, Undertow
Week 6    Luma           Daydream, Moonshot, Afterglow

In Freeplay, select the tutorial or any one song. Press V for Soundcheck.
Left and Right choose difficulty. Press Enter to begin. Esc goes back.

Listen for the rival, then answer as Zip. Play the four lanes on the right.
Use the left, down, up, and right arrow keys or D F J K. Press when the arrow
hits its target. Keep a long note held until its tail meets the target.
Zip sings along with the recording. Miss an arrow and you hear a scratch
that cuts off the rest of that syllable. The next note stays in time.
During BREAK! relax your hands and look for the next call.
Clearing a song plays a bright chord. On a loss, a snap leads into Off Air.
Pick Retry or Back to leave the loop and play again.
Enter pauses or resumes. Pick Restart Song to retry the current song.
R also retries with the default controls. Esc leaves the stage.
Options > Preferences includes volume, motion and timing adjustment.
If you consistently hit late, add a few milliseconds to the timing offset.
Each clear saves your personal best for the song and difficulty. Reopen
the game in the same browser at the same location to keep your records.
If storage is unavailable, results show Session only.

Open soundcheck.html to hear and export the music or watch the charts.
A is the rival. B is Zip. Vocals plays both singers without the band.
Use [ or ] to pause on the previous or next syllable. Solo A or B to
step through one singer's part. Press Space to play from that point.
WAV and MP3 save the full mix. Choose a part and use the WAV button beside
the selector for an individual stem or a split A/B track. Keep the .parts.js
files in place. They contain the three lossless channels for each song.

Choose Arts > Poses to see the cast in motion. Click a direction to freeze
that pose. Use Left and Right to compare singers or Play to resume.
Choose Vee to see her sway and break routine. Click an image to enlarge it.
Up and Down switch albums. You can also view eleven loops in portraits.html.
The earlier pose-lab.html includes the first two short demo recordings.
"""


def game_files():
    files = set()
    for rule in CONTENT:
        found = {p for p in ROOT.glob(rule) if p.is_file() and p.resolve().is_relative_to(ROOT)}
        if not found:
            raise FileNotFoundError(rule)
        files.update(found)
    for i in range(1, 7):
        folder = ROOT / 'music' / f'set{i}'
        assert len(list(folder.glob('*.parts.js'))) == (4 if i == 1 else 3)
        for part in folder.glob('*.parts.js'):
            name = part.name.removesuffix('.parts.js')
            for tail in ('.wav', '.mp3', '-Count.wav'):
                if folder / (name + tail) not in files:
                    raise FileNotFoundError(name + tail)
    return sorted(files)


def build(out):
    files = game_files()
    out.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(out, "x") as package:
        package.writestr("SNF/START HERE.txt", PLAY.replace("\n", "\r\n"), ZIP_DEFLATED)
        for src in files:
            compression = ZIP_STORED if src.suffix in (".png", ".gif", ".mp3") else ZIP_DEFLATED
            package.write(src, "SNF/" + src.relative_to(ROOT).as_posix(), compression)
    with ZipFile(out) as package:
        bad = package.testzip()
        if bad is not None:
            raise ValueError("Damaged file " + bad)
        for src in files:
            name = "SNF/" + src.relative_to(ROOT).as_posix()
            if package.read(name) != src.read_bytes():
                raise ValueError("Unexpected content " + name)
        print(f"{out}  /  {len(package.namelist())} verified files  /  {out.stat().st_size / 2**20:.1f} MiB")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="new ZIP file to create")
    build(parser.parse_args().output)
