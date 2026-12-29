@README.md

# For coding agents

- Run `python3 tools/check.py` after every edit. It must print "All good".
- It cannot see layout. After a change to CSS or a script, look at the page in both languages, at desktop and phone width, with the dots moving and paused, and in print.
- Open only the file you need: text in `index.html` / `stories.html`, look in the `.css`, behaviour in the `.js` of the same name. In the `.html`, search for the section id; in the `.js`, for `// -----` and `// =====`.
- No framework, no build step, no dependencies. The page says so in public.
- Never run a formatter on the HTML: spaces and line breaks between inline tags show up in the text.
- What both pages share is in `site.css` and `site.js`, loaded before the page's own files; a page rule wins when both set the same thing. Test both pages after changing them.
- Still written twice: the nav, the icons and the language boot script (`.html`; the script must stay inline, it runs before the first paint), and the colours (`.css`). Change both.

## Facts are repeated

Before changing a number, a date, a job title or who did what, search for it in both languages (`700–800 ms` and `700〜800ms`) and in every place:

- `index.html`: text, `<meta>` tags, the JSON-LD block; `index.js`: constants and `SAY`
- `stories.html`: hero, cover, text, `<meta>` tags; `stories.js`: constants in `DRAW`
- `ja/index.html`, `ja/stories.html`: preview text
- `tools/og.html`, then rebuild `og.png`
- `resource/*.pdf`: made outside this repo, so tell the user what no longer matches

Never invent or round up a claim. If the source is not in the repo, ask.

## This may be missing on your machine

- `reference/` is git-ignored. Without it, compare with the PDFs in `resource/`.
- `uv`, for the fonts: any Python with `fonttools` and `brotli` can run `tools/make-fonts.py`.
- Chrome, Brave or Edge, for `og.png`: any other Chromium browser works with `BROWSER=/path/to/it sh tools/make-og.sh`.
