---
name: carousel
description: Create a 5-7 slide Instagram carousel on a topic, render it to JPEGs, get the user's approval, then commit and push it to GitHub so the publish workflow posts it to Instagram. Use when the user asks for an Instagram post, carousel, or types /carousel <topic>.
argument-hint: <topic and any angle/audience notes>
---

# Instagram carousel workflow

Topic from the user: **$ARGUMENTS**

Follow these steps in order. Never push without explicit approval in chat.

## 1. Plan the folder
- `slug` = topic in lowercase snake_case, ASCII only, max ~40 chars (e.g. `ai_in_supply_chain`).
- `date` = today, `YYYY-MM-DD`.
- Folder: `posts/<slug>_<date>/`. If it exists, append `_2`, `_3`, ...

## 2. Write `posts/<slug>_<date>/post.json`
Schema:
```json
{
  "topic": "Human readable topic",
  "date": "YYYY-MM-DD",
  "publish": false,
  "caption": "Hook line.\n\nValue paragraph(s).\n\nCTA (save/share/comment prompt).",
  "hashtags": ["#tag1", "#tag2"],
  "slides": [
    { "type": "cover",   "kicker": "Short label", "heading": "Hook with a **highlight**", "body": "Optional subline" },
    { "type": "content", "heading": "Point title", "body": "1-2 short sentences", "bullets": ["optional", "max 3"] },
    { "type": "stat",    "stat": "73%", "heading": "What the number means", "body": "Optional source/context" },
    { "type": "quote",   "heading": "A memorable line", "body": "Attribution" },
    { "type": "cta",     "heading": "Closing takeaway", "body": "What to do next" }
  ]
}
```
Content rules:
- **5-7 slides total.** Slide 1 is always `cover`; last is always `cta`. Middle slides are `content` (mostly), with at most one `stat` or `quote`.
- One idea per slide. Cover heading <= 8 words. Content heading <= 7 words; body <= 25 words; bullets <= 3, each <= 8 words. Use `**word**` to highlight 1-3 key words per slide.
- Do not invent statistics. Only use a `stat` slide for a figure you are confident is real, and name the source in `body`; otherwise use a `content` slide.
- Caption: <= 2,000 characters, hook in the first line, short paragraphs, ends with a question or CTA. 8-15 relevant hashtags (max 30) in `hashtags`, not in the caption.
- Tone: practical, confident, first person where natural; no emojis in slide text (a few are fine in the caption).

## 3. Render
```
npm run render -- posts/<slug>_<date>
```
(First run in a fresh clone: `npm install`.) Exit code 2 means text overflows on the listed slides: shorten that copy and re-render until it passes.

## 4. Review it yourself, then show the user
- Read each `slide_XX.jpg` to check layout and typos; fix and re-render if needed.
- Send all slide images to the user with SendUserFile (display: render), and paste the caption + hashtags in chat.
- Ask: approve, or what to change. Apply edits to `post.json`, re-render, and show again. Repeat until approved.

## 5. On approval: commit and push
1. Set `"publish": true` in `post.json`.
2. Run:
   ```
   git pull --rebase
   git add posts/<slug>_<date>
   git commit -m "post: <topic>"
   git push
   ```
3. Tell the user the push triggers the **Publish to Instagram** GitHub Action, which posts the carousel and commits back `published.json` (media id + permalink). Link: https://github.com/harish-vellathery/SocialMedia/actions
4. If they want confirmation, wait ~2 minutes, `git pull`, and read `posts/<slug>_<date>/published.json` for the permalink. If it is missing, check the latest run with them in the Actions tab.

Never delete or overwrite another post folder. Never set `publish: true` without approval.
