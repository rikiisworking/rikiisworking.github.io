"""Finds the mistakes that make no noise in the browser. Needs only Python 3 and git:
    python3 tools/check.py

- text, aria-label or title in one language only, or an empty translation
- links to a file that is not in git (letter case counts, as on the live site) or to a #section that does not exist
- a kanji that is not in fonts/jp-*.woff2
- a <section data-scene> without a row in SCENES (index.js), or the other way round
- a changed .css or .js whose ?v= is still the old one: visitors could get the new page with the old file
"""
import hashlib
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

print("\n".join(problems) or "All good")
sys.exit(bool(problems))
