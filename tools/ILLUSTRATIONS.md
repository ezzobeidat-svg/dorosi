# دليل الرسومات التوضيحية لدروس «دروسي»

This guide is read by every scheduled lesson task. Follow it for every lesson.

## 1. What to draw
- Include **1–3 original illustrations** per lesson that genuinely help understanding (not decoration). Prefer one strong figure over three weak ones.
- Good types: labeled schematic / diagram, process or step flow, timeline, comparison table-graphic, simple chart of real numbers, concept map, map sketch, anatomy-style schematic, formula/structure card, before/after.
- Ideas by subject:
  - Philosophy / world history: timeline, map sketch of places, "who influenced whom" map, concept map of the argument.
  - Psychiatric meds: receptor → effect → side-effect map, dopamine pathways schematic, dose/titration chart, monitoring timeline, comparison chart within the group.
  - ECG: schematic strips on ECG grid paper (correct 1 mm / 5 mm squares, 25 mm/s), labeled waves/intervals, lead placement diagram, axis wheel.
  - Canada exams: priority/algorithm flowchart, lab value chart, mechanism diagram.
  - Bar exam: deadlines timeline, decision tree of the legal rule, comparison table of sections.
  - Negotiation / leadership / management / relationships / mystery / presence / storytelling: model diagram (e.g. ZOPA line, 2x2, cycle, story arc), dialogue flow, checklist card.
  - Drawing lessons: construction diagrams (proportions in heads, mannequin, light & shadow on simple forms, perspective boxes) — schematic line drawings only.
  - English grammar: timeline of the tense, formula card, comparison chart.
- Accuracy first: every label, number and value in a figure must be correct and match the lesson text.
- Never reproduce copyrighted artwork, textbook figures, logos, brand characters or photos of real people. No gore. Medical images are clean schematics.

## 2. How to make them (Arabic must render correctly)
- Build each figure as SVG or HTML+CSS (or matplotlib for numeric charts), with labels in Arabic (and English/Hebrew terms where the lesson uses them).
- Render to PNG with **Playwright Chromium** (`pip install playwright --break-system-packages && python -m playwright install chromium` if missing), viewport width ~1200 px, `device_scale_factor=2`, transparent-free white or very light background. Chromium shapes Arabic correctly; **do not** rasterize Arabic text with PIL or cairosvg (letters come out disconnected).
- Font: a font with Arabic glyphs (e.g. Noto Naskh Arabic / Noto Sans Arabic / DejaVu Sans); set `dir="rtl"` on Arabic text.
- Keep text large enough to read on a phone (≥ 22 px at 1200 px width). High contrast, no white text on light colors.
- **Look at every PNG** (open it with the Read tool) before using it: fix overlapping labels, clipped text, wrong values. Keep each file < 600 KB.

## 3. Where to put them (GitHub → his website)
1. Attach the repo with the add_repo tool: owner `ezzobeidat-svg`, repo `dorosi`, access `push`. Clone it shallow as the tool instructs.
2. Save files as `assets/<folder>/<lesson-number>-<k>.png` (folder is given in your task prompt; k = 1, 2, 3).
3. `git add` **only those new files under `assets/`** — never modify, move or delete any other file in the repo.
4. Commit with message `رسومات: <subject> <lesson-number>` and push to `main` (pull --rebase first if the push is rejected; retry once).
5. Public URL of each image: `https://ezzobeidat-svg.github.io/dorosi/assets/<folder>/<file>.png` (GitHub Pages publishes it within ~1–2 minutes; you don't need to wait).

## 4. How to show them
- **Email htmlBody:** place each figure inside the section it explains:
  `<img src="URL" alt="وصف قصير بالعربية" width="640" style="display:block;width:100%;max-width:640px;height:auto;margin:12px auto;border:1px solid #e5e7eb;border-radius:8px">`
  followed by a one-line caption in dark gray (`<p style="color:#374151;font-size:14px;text-align:center">الشكل 1: …</p>`). Never use inline `<svg>` in emails (Gmail removes it).
- **Plain-text body:** add a line `الشكل 1: <caption> – <URL>`.
- **Chat:** also send the PNG files with SendUserFile next to the lesson.
- If the GitHub push fails, still send the lesson: attach nothing, keep the figures in chat via SendUserFile, and add one line in the email saying the figures are in the chat session.
