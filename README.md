# Changho Park — profile page

**Live site: [rikiisworking.github.io](https://rikiisworking.github.io/)**

A static profile (EN / 日本語). No build step is needed: `index.html` is the profile, and `stories.html` tells four engineering stories in more detail. Each page has its text in the `.html`, its look in the `.css` and its script in the `.js` of the same name. What both pages use (fonts, nav, buttons, language switch, pause button, the @ sign) is in `site.css` and `site.js`, loaded first.

## Publish on GitHub Pages

1. Create a repository named `rikiisworking.github.io`.
2. Push `index.html`, `index.css`, `index.js`, `stories.html`, `stories.css`, `stories.js`, `site.css`, `site.js`, `404.html`, `ja/`, `fonts/`, `resource/`, `og.png`, `favicon.svg`, `favicon.png`, `apple-touch-icon.png`, `_config.yml` and this README to the `main` branch. `_config.yml` keeps the Markdown notes and `tools/` off the published site.
3. In the repo, open **Settings → Pages**, set Source to *Deploy from a branch*, and pick `main` / `/ (root)`.
4. The site goes live at `https://rikiisworking.github.io/`.

## Editing

- After changing a `.css` or `.js`, run `python3 tools/check.py` and copy the new `?v=` it prints into the page (into both pages for `site.css` and `site.js`). Without it, a visitor could briefly get the new page with the old file.
- Every piece of text appears twice, as `<span lang="en">…</span><span lang="ja">…</span>`. Edit both. In Japanese headings and captions, put `<wbr>` where a line may break; a phrase without one stays together.
- **The dots.** 5,000 dots run through the page, except the solid bands (About, Stack with the languages). Each `<section data-scene>` has one row in `SCENES` in the script, under the section's `id`: `dot` and `lit` (the colours of a dot and of a highlighted one), `moves` (`false` lets the page stop drawing there, which saves battery) and `place` (where dot *i* belongs). The ground and text colours are in the CSS, as `--bg` and `--ink`. The script names scenes by id (`BOXES[IDX.ai]`, `a === IDX.ai`), never by number. To add or remove a scene, edit the section, its row and its CSS colours. A section without a menu link lights up the link of the section before it. A few rules go by neighbour: the first scene is the hero, in every scene before `architecture` the dots keep clear of the text, and the last scene comes after the solid bands.
- **The opening.** The first screen starts without dots; they pour in from the top and form the 15 streams within a second (`OPENING` in the script). The text is there from the first frame. It is skipped with "reduce motion", when paused, and when the page opens further down.
- **One scene leaves the two columns on wide screens.** The pipeline runs from edge to edge between its title and its text. The script measures the text in `resize()` and gives the dots the room that is left, so longer text there makes the picture lower. On phones the picture stays above the text. Scrolling adds to the flow here, in the hero and between the two nodes (`flow` in `frame()`; the 400 ms pulse keeps its pace), so the pinned pictures answer to it.
- **The dots are the numbers.** If a number in the text changes, change the script too: `N` (5,000 dots = ~5 s in ms, and 5,000+ pairs), `AFTER` (750 = middle of 700–800 ms), and `% .4` in `frame()` (the 400 ms pulse of the two nodes). The labels beside the pipeline come from the `<ol class="flow">` list. On wide screens the ~5 s grid fills the whole window and leaves room for the text (`layCells()`), so longer text there makes the dots smaller, never fewer.
- **The two nodes are playable.** The buttons in the 400 ms scene call `setPair()`: `stop` stops whichever node is leading (the other takes over and stays leader afterwards), and `ok` starts it again. The sentences are in `SAY`. On phones the `.rest` part of the paragraph is hidden, because the line under the buttons says the same. Where the text would leave the nodes, or the @ of the contact scene, less than 90px (a zoomed window, a small phone), `resize()` adds `long` to that section and the text scrolls over the dots.
- Without WebGL the page is plain text on colour. With "reduce motion" set in the OS, the dots stand still and only change with scrolling. The pause button in the corner does the same (the choice is remembered in the browser).
- Accessible names: `aria-label` / `title` hold the English text; add `data-aria-ja` / `data-title-ja` for Japanese and the language toggle swaps them.
- **The career layers.** Each job is a layer with one share of the 5,000 dots per month worked, and the job being read opens up (`layOut()`). They follow the `data-from="YYYY.MM"` / `data-to="YYYY.MM"` on each job's `.period`; the names come from its `<h3>`. A job with no `data-to` runs to today. A click on a layer goes to its job (`jobAt()`).
- **Career lists.** Each job shows two to four points. Bisonai also has a `<details>` per product; if you add or remove a point there, correct the count in its `<summary>`. Printing opens them.
- **The exam score.** 1,000 points, 832 of them large (`832` in the script; five dots lie on each point). If the score changes, change it there and in the text.
- `index.html` has one fixed look (each scene has its own colours). In `stories.html` the hero and the four covers are fixed too; only the reading parts follow the visitor's light/dark setting.
- **Story covers.** Each story in `stories.html` opens with a cover that shows how the problem worked. Scrolling moves it from before to after (`DRAW.leak`, `DRAW.follow`, `DRAW.limit` and `DRAW.locks` in the script; all are illustrations, not measured data; in the first, the lowest Node.js column stands for the 100% that "~30%" is compared with). In the second, the market price is invented but the clock is real: `15` and `.4` in `DRAW.follow` are the seconds between price updates. If a number changes, update the cover, the coloured band in the hero, and the text.
- **To add a story,** copy an `<article>` in `stories.html` with a new `id`, and give it its link in the nav, its band in the hero (`.toc`), its colour class and its row in `DRAW`. Then change "four" / 4つ in `stories.html`, `ja/stories.html` and this file, and link to it from the job.
- **From page to page.** A link to a story carries the large number of its scene to the story's cover (a view transition: the rules are in `site.css`, the names are set in `index.js` and at the end of `stories.js`). For that, `stories.html` waits with its first paint until `<div id="end">` when the address names a story. Other browsers just load the page.
- **Contact is on both pages.** The last block of `stories.html` repeats the text and links of `#contact` in `index.html`: change both.
- **The sharded map is playable.** In the fourth story, `shards` in the script drops reads (small dots) into eight parts. The buttons, or a click on a part, send an update that locks one part or everything. With "reduce motion" or the pause button it shows one still moment. Without JavaScript and in print, the two `.still` panels take its place, so change both together.
- Fonts: Latin text is [Onest](https://github.com/simpals/onest), served from `fonts/` (SIL Open Font License, `fonts/OFL.txt`); Japanese is IBM Plex Sans JP (`fonts/OFL-IBMPlexSansJP.txt`), cut down to the characters the two pages use and named "Site Sans JP". After adding Japanese text, run `uv run --no-project --with fonttools --with brotli tools/make-fonts.py`; until then a new kanji shows in the visitor's system font. It also rewrites `tools/font-chars.txt`, which `tools/check.py` reads.
- **Japanese links.** Share `https://rikiisworking.github.io/ja/` (or `/ja/stories.html`) with Japanese readers: the link preview is in Japanese and the page opens in Japanese. Both files only hold the preview text and forward to `?lang=ja`, which works on either page.
- Printing or "Save as PDF" uses a dedicated A4 layout (always light, all lists opened).
- `og.png` (1200×630) is the link-preview image for LinkedIn, Slack, etc. If the domain changes, update the `og:url`, `og:image` and `canonical` tags in `<head>`.
- The tab icon is `favicon.svg`: streams of dots merging into one, as on the first screen. `favicon.png` (48×48) and `apple-touch-icon.png` (180×180, square because iOS rounds it) are renders of it, so redo both if it changes.
- To change the preview image, edit `tools/og.html`, then run `sh tools/make-og.sh` (needs Chrome, Brave or Edge).

## Maintenance

**Update flow:** edit, preview, then commit and push. Pages redeploys in about a minute.

```sh
python3 tools/check.py           # missing translations, dead links, kanji missing from the font, scenes without a row, key numbers, dates or repeated text that differ, old ?v=
sh tools/shot.sh index.html ai   # a picture of one section, desktop and phone (page, id)
sh tools/smoke.sh                # script errors: opens both pages in a hidden browser (needs Chrome, Brave or Edge)
sh tools/perf.sh                 # speed: load, weight, frame times, drawing when idle (about a minute; run nothing beside it)
python3 -m http.server 8000      # preview at http://localhost:8000 (check EN/JA, mobile, print)
git commit -am "Update …" && git push
```

**Updates itself:** the current job's dots and tenure (no `data-to`), and the footer year.

**Review when your role changes, or every ~6 months:**

- Career: on a finished job's `.period`, set `data-to="YYYY.MM"` and change the visible dates in both languages; add the new job. Then change `worksFor` in the JSON-LD, and search `index.html` for `current`, `now`, `today`, `previous`, 現在, 現職 and 前職
- Hero lines (role, availability, languages and visa), and the summary in About
- Languages: the test scores beside each language ("studying for N1")
- AI section: certifications and the "Next: studying for CCAR-P" line
- Tech stack
- Impact numbers, and the matching constants in the script
- `og.png` if the role, location or metrics change (then refresh LinkedIn's cache with Post Inspector)
- The résumé PDFs in `resource/`, and every other place that repeats a fact: see "Facts are repeated" in `CLAUDE.md`

**Reference material:** `reference/` holds the résumé sources the page is based on (職務経歴書, 履歴書, English résumé, intro deck). It is **git-ignored on purpose**: the files contain your phone number, birth date and address, and this repo is public. When you update your résumé, replace the files there and sync the page to match.
