@README.md

# For coding agents

- Run `python3 tools/check.py` after every edit. It must print "All good". It reads the files but runs no script.
- After changing a `.js` file, or an id, class or `data-` attribute in the `.html`, also run `sh tools/smoke.sh`. It must print "Scripts OK".
- Neither can see layout, and `smoke.sh` does not print, click on the pictures (career layers, sharded map) or switch between light and dark: try those yourself if you change them. After a change to CSS or a script, look at the page in both languages, at desktop and phone width, with the dots moving and paused, and in print. `sh tools/shot.sh index.html interval` takes a picture of one section (page, id) on a desktop in English and on a phone in both languages, and prints where it is: look at it. A `--window-size=390` of your own gives a wrong picture.
- For a performance review, run `sh tools/perf.sh` instead of writing a benchmark: load, weight, frame times while scrolling, and what still draws when idle or paused. The top of the file says what the numbers mean and how to compare with an older commit. If it lacks a measurement, add it there.
- Open only the file you need: text in `index.html` / `stories.html`, look in the `.css`, behaviour in the `.js` of the same name. In the `.html`, search for the section id; in the `.js`, for `// -----` and `// =====`.
- No framework, no build step, no dependencies. The page says so in public.
- Never run a formatter on the HTML: spaces and line breaks between inline tags show up in the text.
- What both pages share is in `site.css` and `site.js`, loaded before the page's own files; a page rule wins if its selector is at least as specific as the shared one (it then also beats the phone rules in `site.css`). Test both pages after changing them.
- Still written twice: the nav, the icons, the contact text and links, and the language boot script (`.html`; the script must stay inline, it runs before the first paint). Change both; `check.py` compares the last two.
- Colours are written out in many files: search for the hex value in every `.css`, `.js`, `.html` (also `404.html` and `tools/og.html`) and `favicon.svg`.
- The phone layout starts at 860px in the three `.css` files (also written as 861px) and in `resize()` in `index.js`. Change all of them together; `check.py` compares them.

## Facts are repeated

`NUMBERS` in `tools/check.py` holds the key numbers. To change one, change it there first and run the check: it lists the places that are left. It does not know the other numbers (`70%`, `32+`, `720`), dates, titles, `og.png` or the PDFs.

Before changing a number, a date, a job title or who did what, search for the bare number (`700`, not `700–800 ms`: spaces and dashes differ), then for what is worked out from it (`85%`, `750`, `.75`), in every place:

- `index.html`: text, `<meta>` tags, the JSON-LD block; `index.js`: constants, `SAY` and the tab titles in `site.start()`
- `stories.html`: hero, cover, text, `<meta>` tags; `stories.js`: constants in `DRAW` and the tab titles
- `ja/index.html`, `ja/stories.html`: preview text
- `tools/og.html`, then rebuild `og.png`
- `resource/*.pdf`: made outside this repo, so tell the user what no longer matches

Never invent or round up a claim. If the source is not in the repo, ask.

## This may be missing on your machine

- `reference/` is git-ignored. Without it, compare with the PDFs in `resource/`.
- `uv`, for the fonts: any Python with `fonttools` and `brotli` can run `tools/make-fonts.py`.
- Chrome, Brave or Edge, for `tools/smoke.sh`, `tools/shot.sh`, `tools/perf.sh` and `tools/make-og.sh`: for another Chromium browser, put `BROWSER=/path/to/it` in front.
