---
name: reel
description: Create a 15-40 second animated Instagram Reel (9:16 kinetic-text video) on a topic, render it to MP4, get the user's approval, then commit and push it to GitHub so the publish workflow posts it to Instagram as a Reel. Use when the user asks for a reel, short video, or types /reel <topic>.
argument-hint: <topic and any angle/audience notes>
---

# Instagram Reel workflow

Topic from the user: **$ARGUMENTS**

Follow these steps in order. Never push without explicit approval in chat.

## 1. Plan the folder
- `slug` = topic in lowercase snake_case, ASCII only, max ~40 chars.
- `date` = today, `YYYY-MM-DD`.
- Folder: `reels/<slug>_<date>/`. If it exists, append `_2`, `_3`, ...

## 2. Write `reels/<slug>_<date>/reel.json`
```json
{
  "topic": "Human readable topic",
  "date": "YYYY-MM-DD",
  "publish": false,
  "caption": "Hook line.\n\nValue paragraph.\n\nQuestion or CTA.",
  "hashtags": ["#tag1", "#tag2"],
  "music": null,
  "music_volume": 0.6,
  "scenes": [
    { "type": "hook",  "kicker": "Short label", "heading": "Scroll-stopping hook with **highlight**", "body": "Optional promise, e.g. '3 fixes in 20 seconds'" },
    { "type": "point", "heading": "Point title", "body": "One short sentence", "bullets": ["optional", "max 3"] },
    { "type": "stat",  "stat": "73%", "heading": "What it means", "body": "Source" },
    { "type": "quote", "heading": "A memorable line", "body": "Attribution" },
    { "type": "cta",   "heading": "Closing takeaway", "body": "Save / follow prompt" }
  ]
}
```
Content rules:
- **5-8 scenes, 15-40 seconds total.** First scene is always `hook`, last is always `cta`. Middle scenes are mostly `point`, with at most one `stat` or `quote`.
- Each scene's length is set automatically from its word count (2.8-6s). Only set `"duration": <seconds>` on a scene if it needs to stay up longer or shorter.
- The hook must land in the first 2 seconds: <= 7 words, a bold claim, question or promise. Point heading <= 6 words; body <= 14 words; bullets <= 3 of <= 5 words. Reels are read fast, so keep it shorter than a carousel. Use `**word**` to highlight 1-2 words per scene.
- `point` scenes are numbered 01, 02, ... automatically.
- Do not invent statistics. Use `stat` only for a figure you are confident is real, and name the source in `body`.
- Caption <= 2,000 characters; 5-12 hashtags in `hashtags`, not in the caption.
- `music`: path to an MP3/M4A inside `assets/music/` that the user has rights to (royalty-free), or `null` for a silent track. Never download music yourself; ask the user if they want a track and which file.

## 3. Render
```
npm run reel -- reels/<slug>_<date> --preview
```
`--preview` writes one still per scene (`scene_XX.jpg`) in a few seconds. Read them to check the copy and layout. Exit code 2 means text overflows the safe area: shorten it and re-run.

When the stills look right, render the video (about 1 minute):
```
npm run reel -- reels/<slug>_<date>
```
This writes `reel.mp4` (1080x1920, H.264/AAC, 30fps) and `cover.jpg`. Then delete the `scene_XX.jpg` preview stills.

(First run in a fresh clone: `npm install`.)

## 4. Show the user
- Send `reel.mp4` with SendUserFile (display: render). If it can't play inline, also send `cover.jpg` and a contact sheet of frames (extract with `node_modules/ffmpeg-static/ffmpeg.exe -ss <t> -i reel.mp4 -frames:v 1 out.jpg`).
- Paste the scene script, caption and hashtags in chat, plus the total length.
- Ask: approve, or what to change. Edit `reel.json`, re-render, show again. Repeat until approved.

## 5. On approval: commit and push
1. Set `"publish": true` in `reel.json`. Make sure no `scene_XX.jpg` stills are left in the folder.
2. Run:
   ```
   git pull --rebase
   git add reels/<slug>_<date>
   git commit -m "reel: <topic>"
   git push
   ```
3. Tell the user the push triggers the **Publish to Instagram** GitHub Action, which uploads the Reel (Instagram processing takes 1-3 minutes) and commits back `published.json` with the permalink. Link: https://github.com/harish-vellathery/SocialMedia/actions
4. For confirmation: wait ~3 minutes, `git pull`, and read `reels/<slug>_<date>/published.json`.

Never delete or overwrite another reel or post folder. Never set `publish: true` without approval.
