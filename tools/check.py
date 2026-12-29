"""Finds the mistakes that make no noise in the browser. Needs only Python 3:
    python3 tools/check.py

- text, aria-label or title in one language only
- links to a file or #section that does not exist
- a kanji that is not in fonts/jp-*.woff2
- a <section data-scene> without a row in SCENES (index.js), or the other way round
- a changed .css or .js whose ?v= is still the old one: visitors could get the new page with the old file
"""
import hashlib
import pathlib
import re
import sys
from html.parser import HTMLParser
from urllib.parse import unquote

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://rikiisworking.github.io/"
VOID = {"meta", "link", "br", "wbr", "img", "input", "hr"}
problems = []


class Page(HTMLParser):
    def __init__(self, name):
        super().__init__()
        self.name, self.ids, self.links, self.scenes = name, set(), [], []
        self.open = [("", 0, [])]   # tag, line, languages of its direct children
        self.feed((ROOT / name).read_text(encoding="utf-8"))
        if len(self.open) > 1:
            self.problem(self.open[-1][1], f"<{self.open[-1][0]}> is never closed")

    def problem(self, line, text):
        problems.append(f"{self.name}:{line}: {text}")

    def handle_starttag(self, tag, attrs):
        attrs, line = dict(attrs), self.getpos()[0]
        self.open[-1][2].append(attrs.get("lang"))
        if "id" in attrs:
            self.ids.add(attrs["id"])
        if "data-scene" in attrs:
            self.scenes.append(attrs.get("id"))
        self.links += [(line, attrs[k]) for k in ("href", "src") if k in attrs]
        if (attrs.get("content") or "").startswith(SITE):   # og:url, og:image
            self.links.append((line, attrs["content"]))
        if self.name in BILINGUAL:
            for name, ja in (("aria-label", "data-aria-ja"), ("title", "data-title-ja")):
                if (name in attrs) != (ja in attrs):
                    self.problem(line, f"<{tag}> needs both {name} and {ja}")
        if tag not in VOID:
            self.open.append((tag, line, []))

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
        _, start, langs = self.open.pop()
        if self.name in BILINGUAL and langs.count("en") != langs.count("ja"):
            self.problem(start, f'<{tag}> has {langs.count("en")} lang="en" and {langs.count("ja")} lang="ja" children')


BILINGUAL = ("index.html", "stories.html")
pages = {name: Page(name) for name in (*BILINGUAL, "404.html", "ja/index.html", "ja/stories.html")}

for page in pages.values():
    for line, link in page.links:
        if link.startswith(SITE):
            link = "/" + link[len(SITE):]
        if re.match(r"[a-z]+:", link):
            continue   # another site, or mailto:
        path, _, anchor = link.partition("#")
        path, _, query = path.partition("?")
        path = unquote(path)
        target = ROOT / path.lstrip("/") if path.startswith("/") else (ROOT / page.name).parent / path if path else ROOT / page.name
        target = (target / "index.html" if target.is_dir() else target).resolve()
        if not target.exists():
            page.problem(line, f"no such file: {link}")
        elif anchor and target.suffix == ".html" and anchor not in pages[target.relative_to(ROOT).as_posix()].ids:
            page.problem(line, f"no such id: {link}")
        elif target.suffix in (".css", ".js"):
            version = "v=" + hashlib.sha256(target.read_text(encoding="utf-8").encode()).hexdigest()[:8]
            if query != version:
                page.problem(line, f"{target.name} has changed, link to {path}?{version}")

covered = set((ROOT / "tools/font-chars.txt").read_text(encoding="utf-8"))
for name in (*BILINGUAL, "site.js", "index.js", "stories.js"):
    for number, line in enumerate((ROOT / name).read_text(encoding="utf-8").splitlines(), 1):
        missing = {c for c in line if ord(c) >= 0x2E80} - covered   # from here on: Japanese, which Onest does not have
        if missing:
            problems.append(f'{name}:{number}: not in the Japanese font: {"".join(sorted(missing))} (run tools/make-fonts.py, see README)')

source = (ROOT / "index.js").read_text(encoding="utf-8")
table = re.search(r"^  var SCENES = \{\n(.*?)^  \};", source, re.S | re.M)
rows = re.findall(r"^    (\w+): \{", table[1], re.M) if table else []
if sorted(rows) != sorted(map(str, pages["index.html"].scenes)):
    problems.append(f'index.js: the rows of SCENES are {rows}, but the sections with data-scene are {pages["index.html"].scenes}')
for name in sorted(set(re.findall(r"\bIDX\.(\w+)", source)) - set(rows)):
    problems.append(f"index.js: IDX.{name} is not a scene")

print("\n".join(problems) or "All good")
sys.exit(bool(problems))
