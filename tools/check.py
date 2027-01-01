"""Finds the mistakes that make no noise in the browser. Needs only Python 3 and git:
    python3 tools/check.py

- text, aria-label or title in one language only, or an empty translation
- broken JSON-LD
- links and url(…) to a file that is not in git (letter case counts, as on the live site) or to a #section that does not exist
- a kanji that is not in fonts/jp-*.woff2
- a <section data-scene> without a row in SCENES (index.js), or the other way round
- the contact block or the language script changed on one page only
- a robots tag, or a wrong canonical, og:url or og:image; a Japanese link that forwards nowhere; differing mailto: addresses
- the same id twice, a "5 highlights" that is not the length of its list, dates of a job that differ from its data-from / data-to
- a key number (NUMBERS below) that differs between the pages, the previews and the scripts
- a phone breakpoint in a .css file that differs from the one in index.js
- a changed .css or .js whose ?v= is still the old one: visitors could get the new page with the old file
"""
import hashlib
import html
import json
import pathlib
import posixpath
import re
import subprocess
import sys
from html.parser import HTMLParser
from urllib.parse import unquote

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://rikiisworking.github.io/"
VOID = set("area base br col embed hr img input link meta source track wbr".split())   # tags that are never closed
problems = []


class Page(HTMLParser):
    def __init__(self, name):
        super().__init__()
        self.name, self.ids, self.links, self.scenes = name, set(), [], []
        self.open = [["", 0, [], None, False]]   # tag, line, languages of its direct children, its own language, has text
        self.feed((ROOT / name).read_text(encoding="utf-8"))
        if len(self.open) > 1:
            self.problem(self.open[-1][1], f"<{self.open[-1][0]}> is never closed")

    def problem(self, line, text):
        problems.append(f"{self.name}:{line}: {text}")

    def handle_starttag(self, tag, attrs):
        attrs, line = dict(attrs), self.getpos()[0]
        self.open[-1][2].append(attrs.get("lang"))
        if "id" in attrs:
            if attrs["id"] in self.ids:
                self.problem(line, f'id="{attrs["id"]}" is there twice')
            self.ids.add(attrs["id"])
        if "data-scene" in attrs:
            self.scenes.append(attrs.get("id"))
        self.links += [(line, attrs[k]) for k in ("href", "src") if attrs.get(k)]
        if (attrs.get("content") or "").startswith(SITE):   # og:url, og:image
            self.links.append((line, attrs["content"]))
        if self.name in BILINGUAL:
            for name, ja in (("aria-label", "data-aria-ja"), ("title", "data-title-ja")):
                if bool(attrs.get(name)) != bool(attrs.get(ja)):
                    self.problem(line, f"<{tag}> needs both {name} and {ja}")
        if tag not in VOID:
            self.open.append([tag, line, [], attrs.get("lang"), False])

    def handle_data(self, data):
        if data.strip():
            self.open[-1][4] = True

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.open.pop()

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        line = self.getpos()[0]
        if self.open[-1][0] != tag:
            self.problem(line, f"</{tag}> closes <{self.open[-1][0]}> from line {self.open[-1][1]}")
            sys.exit("\n".join(problems))   # everything after this would be noise
        _, start, langs, lang, has_text = self.open.pop()
        if has_text:
            self.open[-1][4] = True
        elif self.name in BILINGUAL and lang:
            self.problem(start, f'<{tag} lang="{lang}"> is empty')
        if self.name in BILINGUAL and langs.count("en") != langs.count("ja"):
            self.problem(start, f'<{tag}> has {langs.count("en")} lang="en" and {langs.count("ja")} lang="ja" children')


BILINGUAL = ("index.html", "stories.html")
pages = {name: Page(name) for name in (*BILINGUAL, "404.html", "ja/index.html", "ja/stories.html")}

listed = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, encoding="utf-8", check=True).stdout.split("\0")
files = {f for f in listed if f and (ROOT / f).exists()}

# Search and link previews, and where the Japanese links forward to
for name, page in pages.items():
    text = (ROOT / name).read_text(encoding="utf-8")
    if name in BILINGUAL and 'name="robots"' in text:
        page.problem(1, "has a robots tag: search engines may drop the page")
    if name != "404.html":
        url = SITE + name.replace("index.html", "")
        for what, want in (('property="og:url" content', url), ('property="og:image" content', SITE + "og.png"), *([('rel="canonical" href', url)] if name in BILINGUAL else [])):
            if f'{what}="{want}"' not in text:
                page.problem(1, f'expected {what}="{want}"')
    if name.startswith("ja/"):
        forward = re.search(r"location\.replace\('([^']+)'", text)
        want = "../" + name[3:].replace("index.html", "") + "?lang=ja"
        if forward and forward[1] != want:
            page.problem(1, f"should forward to {want}")
        if forward:
            page.links.append((text.count("\n", 0, forward.start()) + 1, forward[1]))
        else:
            page.problem(1, "does not forward: no location.replace('…')")
if len(set(re.findall(r'mailto:[^"]+', "".join((ROOT / name).read_text(encoding="utf-8") for name in BILINGUAL)))) != 1:
    problems.append("index.html, stories.html: the mailto: addresses differ")
for page in pages.values():
    for line, link in page.links:
        if link.startswith(SITE):
            link = "/" + link[len(SITE):]
        if re.match(r"[a-z]+:|//", link):
            continue   # another site, or mailto:
        path, _, anchor = link.partition("#")
        path, _, query = path.partition("?")
        path = unquote(path)
        target = page.name   # from the top folder, as git writes it
        if path:
            target = posixpath.normpath(path.lstrip("/") if path.startswith("/") else posixpath.join(posixpath.dirname(page.name), path))
        if (ROOT / target).is_dir():
            target = posixpath.normpath(target + "/index.html")
        if target not in files:
            page.problem(line, f"no such file in git: {link} (new file: git add it; else check the spelling and letter case)")
        elif anchor and target.endswith(".html") and target not in pages:
            page.problem(line, f"add {target} to pages in tools/check.py, to check {link}")
        elif anchor and target.endswith(".html") and anchor not in pages[target].ids:
            page.problem(line, f"no such id: {link}")
        elif target.endswith((".css", ".js")):
            version = "v=" + hashlib.sha256((ROOT / target).read_text(encoding="utf-8").encode()).hexdigest()[:8]
            if query != version:
                page.problem(line, f"{target} has changed, link to {path}?{version}")

# Addresses in url(…), which the loop above does not read
for name in (*pages, "tools/og.html", "site.css", "index.css", "stories.css"):
    text = (ROOT / name).read_text(encoding="utf-8")
    for match in re.finditer(r"""\burl\(\s*['"]?([^'")?#]+)""", text):
        link = match[1].strip()
        if re.match(r"[a-z]+:|//", link):
            continue
        target = posixpath.normpath(link.lstrip("/") if link.startswith("/") else posixpath.join(posixpath.dirname(name), link))
        if target not in files:
            problems.append(f"{name}:{text.count(chr(10), 0, match.start()) + 1}: no such file in git: url({link})")

# What is written on both pages must stay the same
sources = {name: (ROOT / name).read_text(encoding="utf-8") for name in BILINGUAL}
for what, start, end in (("language script", "// Pick the language", "</script>"), ("contact block", "Let’s talk", "LinkedIn</a>")):
    blocks = [re.search(re.escape(start) + ".*?" + re.escape(end), re.sub(r"\s+", " ", text)) for text in sources.values()]
    if not all(blocks):
        problems.append(f"{what}: not found on both pages. If its wording changed, correct tools/check.py")
    elif blocks[0][0] != blocks[1][0]:
        problems.append(f"{what}: index.html and stories.html differ, change both")

# The career: counts in the summaries, and visible dates
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
career = sources["index.html"]
data = re.findall(r'<script type="application/ld\+json">(.*?)</script>', career, re.S)
if not data:
    problems.append("index.html: no JSON-LD block (application/ld+json)")
for block in data:
    try:
        json.loads(block)
    except ValueError as error:
        problems.append(f"index.html: the JSON-LD block is not valid JSON: {error}")
for found, pattern, what in ((r"<details\b", r"<details>.*?</summary>.*?</details>", "<details>"), (r'class="period"[^>]*><span lang="en">[^<]*–', r'data-from="\d+\.\d+"(?: data-to="\d+\.\d+")?>.*?</span></span>', "job period")):
    if len(re.findall(found, career)) != len(re.findall(pattern, career, re.S)):
        problems.append(f"index.html: a {what} is written in a way that tools/check.py cannot read, so it is not checked")
for match in re.finditer(r"<details>(.*?)</summary>(.*?)</details>", career, re.S):
    line, count = career.count("\n", 0, match.start()) + 1, match[2].count("<li>")
    said = re.findall(r"(\d+)(?: highlights?|件)", match[1])
    if said != [str(count)] * 2:
        problems.append(f"index.html:{line}: the summary says {said} (English, Japanese), but the list has {count}")
for match in re.finditer(r'data-from="(\d+)\.(\d+)"(?: data-to="(\d+)\.(\d+)")?>(.*?)</span></span>', career):
    y, m, y2, m2, text = match.groups()
    want = (f"{MONTHS[int(m) - 1]} {y} – " + (f"{MONTHS[int(m2) - 1]} {y2}" if y2 else "Present"), f"{y}.{m} – " + (f"{y2}.{m2}" if y2 else "現在"))
    if not all(w in text for w in want):
        problems.append(f"index.html:{career.count(chr(10), 0, match.start()) + 1}: data-from / data-to mean {want[0]} and {want[1]}, but the text differs")

covered = set((ROOT / "tools/font-chars.txt").read_text(encoding="utf-8"))
for name in (*BILINGUAL, "site.js", "index.js", "stories.js"):
    for number, line in enumerate((ROOT / name).read_text(encoding="utf-8").splitlines(), 1):
        # Japanese starts at 2E80, and Onest does not have it. Emoji (1F000-1FFFF, FE0F) always come from the visitor's system
        missing = {c for c in line if ord(c) >= 0x2E80 and not 0x1F000 <= ord(c) < 0x20000 and c != "\uFE0F"} - covered
        if missing:
            problems.append(f'{name}:{number}: not in the Japanese font: {"".join(sorted(missing))} (run tools/make-fonts.py, see README)')

source = (ROOT / "index.js").read_text(encoding="utf-8")
table = re.search(r"^  var SCENES = \{\n(.*?)^  \};", source, re.S | re.M)
rows = re.findall(r"^    (\w+): \{", table[1], re.M) if table else []
if sorted(rows) != sorted(map(str, pages["index.html"].scenes)):
    problems.append(f'index.js: the rows of SCENES are {rows}, but the sections with data-scene are {pages["index.html"].scenes}')
for name in sorted(set(re.findall(r"\bIDX\.(\w+)", source)) - set(rows)):
    problems.append(f"index.js: IDX.{name} is not a scene")

# The numbers that are written in many places. To change one, change it here first: the check then lists every place that is left.
# Each row: what it is, its value, how it is written (the groups are the value, 〜 is read as –, and (?!…) skips other numbers), and the files that must have it
SLOW, FAST = 5000, (700, 800)   # API response time in ms, before and after
ALL = (*BILINGUAL, "ja/index.html", "ja/stories.html", "tools/og.html")
NUMBERS = (
    ("API response before", f"{SLOW // 1000}", r"(?:~|about |約)(\d+) ?(?:s\b|seconds to|秒(?!が限界|に計算))", (*BILINGUAL, "index.js")),
    ("API response after", "%d–%d" % FAST, r"(\d+)–(\d+) ?ms", BILINGUAL),
    ("API response cut", f"{100 - sum(FAST) * 50 // SLOW}", r"[−-](\d+)%|(\d+)% less|(\d+)%の?短縮", ALL),
    ("N, one dot per ms", f"{SLOW}", r"\bN = (\d+)", ("index.js",)),
    ("AFTER, the middle of the range", f"{sum(FAST) // 2}", r"\bAFTER = (\d+)", ("index.js",)),
    ("price updates before", "15", r"(?<![\d–.])(?<!last )(?<!直近)(?![0-35]\D)(\d+) ?(?:s\b|seconds|秒(?!の))", (*ALL, "stories.js")),
    ("price updates before, drawn", "15", r"held\(t, (\d+)\)|c\.t % \(fast \? \.\d+ : (\d+)", ("stories.js",)),
    ("price updates after", "400", r"(?<![\d,–])(\d\d+) ?(?:ms|milliseconds|ミリ秒)", (*ALL, "index.js", "stories.js")),
    ("price updates after, drawn", ".4", r"time % (\.\d+)|held\(t, (\.\d+)\)|c\.t % \(fast \? (\.\d+)", ("index.js", "stories.js")),
    ("pipeline delay after", "5–10", r"(?!1–2\D)(\d+)–(\d+) ?(?:s\b|seconds|秒)", BILINGUAL),
    ("memory use after", "30", r"(?:~|about |約)(\d+)%(?!の短縮)", BILINGUAL),
    ("price pairs", "5000", r"([\d,]+)(?:\+(?:</span>)? pairs|超のペア|ペア超)", ("index.html",)),
    ("data services", "15", r"(\d+)(?:\+(?:</span>)? (?:extern|services)|以上(?:</span>)?の(?:外部)?サービス)", ("index.html",)),
    ("peak MB/s", "10", r"(\d+) ?MB/(?:s|秒)", ALL),
    ("exam score", "832", r"(\d+)(?:<small>)? / 1,000|k < (\d+) \?|// (\d+) of 1,000", ("index.html", "index.js")),
)
for what, value, written, names in NUMBERS:
    for name in names:
        text = html.unescape((ROOT / name).read_text(encoding="utf-8")).replace("\xa0", " ").replace("〜", "–").replace("<wbr>", "")
        matches = list(re.finditer(written, text))
        if not matches:
            problems.append(f"{name}: {what} ({value}) not found. If the wording changed, correct its row in NUMBERS (tools/check.py)")
        for match in matches:
            got = "–".join(filter(None, match.groups())).replace(",", "")
            if got != value:
                line = text.count("\n", 0, match.start()) + 1
                problems.append(f'{name}:{line}: "{match[0]}": {what} is {value} in NUMBERS (tools/check.py). If this is another fact, leave it and exclude it in that row')

# Widths from 700 to 1000px in @media are taken for the phone breakpoint; smaller and larger ones are fine-tuning
phone = re.search(r"\bnarrow = innerWidth <= (\d+)", source)
if not phone:
    problems.append("index.js: no phone breakpoint (narrow = innerWidth <= …)")
for name in ("site.css", "index.css", "stories.css") if phone else ():
    lines = (ROOT / name).read_text(encoding="utf-8").splitlines()
    widths = [(n, side, int(px)) for n, line in enumerate(lines, 1) if "@media" in line for side, px in re.findall(r"(max|min)-width: *(\d+)px", line)]
    if ("max", int(phone[1])) not in {w[1:] for w in widths}:
        problems.append(f"{name}: no @media with max-width: {phone[1]}px, the phone breakpoint in index.js")
    for number, side, px in widths:
        want = int(phone[1]) + (side == "min")
        if 700 <= px <= 1000 and px != want:
            problems.append(f"{name}:{number}: {side}-width: {px}px, but the phone breakpoint in index.js makes it {want}px")

print("\n".join(problems) or "All good")
sys.exit(bool(problems))
