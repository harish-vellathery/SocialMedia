# SocialMedia – Instagram carousel + Reel pipeline

- To create a carousel, use the `carousel` skill (`/carousel <topic>`). For a video Reel, use the `reel` skill (`/reel <topic>`).
- Reels live in `reels/<topic_slug>_<YYYY-MM-DD>/` with `reel.json`, `reel.mp4`, `cover.jpg`. Render with `npm run reel -- <folder>` (`--preview` for quick stills).
- Posts live in `posts/<topic_slug>_<YYYY-MM-DD>/` with `post.json`, `slide_XX.jpg`, and (after publishing) `published.json`.
- `npm run render -- <post folder>` renders slides from `post.json`. Look and feel: `brand.json` + `scripts/render.mjs`.
- Pushing a folder whose `post.json`/`reel.json` has `"publish": true` and no `published.json` triggers `.github/workflows/publish-instagram.yml`.
- Never push a post without the user's explicit approval in chat.
