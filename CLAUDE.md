@README.md

# For coding agents

- Run `python3 tools/check.py` after every edit. It must print "All good".
- It cannot see layout. After a change to CSS or a script, look at the page in both languages, at desktop and phone width, with the dots moving and paused, and in print.
- Find the part you need before reading: `index.html` and `stories.html` are each a `<style>`, then the text, then one `<script>`. Search for the section id, or for `// -----` and `// =====` in the script.
- No framework, no build step, no dependencies. The page says so in public.
- Never run a formatter on the HTML: spaces and line breaks between inline tags show up in the text.
- `index.html` and `stories.html` each have their own copy of the language boot script, `setLang()`, the pause button, the nav and the `@font-face` rules. Change both.

## Facts are repeated

Before changing a number, a date, a job title or who did what, search for it in both languages (`700–800 ms` and `700〜800ms`) and in every place:

- `index.html`: text, `<meta>` tags, the JSON-LD block, constants in the script
- `stories.html`: hero, cover, text, `<meta>` tags, constants in `DRAW`
- `ja/index.html`, `ja/stories.html`: preview text
- `tools/og.html`, then rebuild `og.png`
- `resource/*.pdf`: made outside this repo, so tell the user what no longer matches

Never invent or round up a claim. If the source is not in the repo, ask.

## This may be missing on your machine

- `reference/` is git-ignored. Without it, compare with the PDFs in `resource/`.
- `uv`, for the fonts: any Python with `fonttools` and `brotli` can run `tools/make-fonts.py`.
- Chrome or Edge, for `og.png`: any Chromium browser works, with `BROWSER=/path/to/it sh tools/make-og.sh`.
