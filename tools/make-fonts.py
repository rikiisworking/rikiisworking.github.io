"""Rebuilds fonts/jp-*.woff2: IBM Plex Sans JP cut down to the characters the two pages use.
Also writes tools/font-chars.txt, the list of those characters that tools/check.py reads.

Run it after adding Japanese text (a missing character falls back to the visitor's system font):
    uv run --no-project --with fonttools --with brotli tools/make-fonts.py
"""
import pathlib
import urllib.request

from fontTools import subset

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools" / ".cache"
SOURCE = "https://github.com/google/fonts/raw/main/ofl/ibmplexsansjp/IBMPlexSansJP-%s.ttf"
WEIGHTS = {400: "Regular", 500: "Medium", 700: "Bold"}

# Every character on the pages that is not plain ASCII, plus all kana, so only a new kanji needs a rebuild
text = "".join((ROOT / page).read_text(encoding="utf-8") for page in ("site.js", "index.html", "index.js", "stories.html", "stories.js"))
wanted = {ord(c) for c in text if ord(c) > 0x7F} | set(range(0x3041, 0x3100)) | {ord(c) for c in "　、。「」（）・ー〜！？"}

CACHE.mkdir(exist_ok=True)
for weight, name in WEIGHTS.items():
    source = CACHE / f"IBMPlexSansJP-{name}.ttf"
    if not source.exists():
        urllib.request.urlretrieve(SOURCE % name, source)
    options = subset.Options(flavor="woff2", hinting=False, layout_features=["kern", "ccmp", "locl"])
    font = subset.load_font(str(source), options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=wanted)
    subsetter.subset(font)
    # The licence reserves the name "Plex" for the original files, so the cut-down copy gets another one
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6, 16):
            record.string = "SiteSansJP-" + name if record.nameID == 6 else "Site Sans JP"
    out = ROOT / "fonts" / f"jp-{weight}.woff2"
    subset.save_font(font, str(out), options)
    print(f"{out.relative_to(ROOT)}: {len(font.getBestCmap())} characters, {out.stat().st_size // 1024} KB")

# Last, so a build that stopped halfway still fails tools/check.py. Every weight has the same characters
(ROOT / "tools" / "font-chars.txt").write_text("".join(map(chr, sorted(font.getBestCmap()))), encoding="utf-8")
