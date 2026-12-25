# SocialMedia – Instagram carousel pipeline

- To create a post, use the `carousel` skill (`/carousel <topic>`).
- Posts live in `posts/<topic_slug>_<YYYY-MM-DD>/` with `post.json`, `slide_XX.jpg`, and (after publishing) `published.json`.
- `npm run render -- <post folder>` renders slides from `post.json`. Look and feel: `brand.json` + `scripts/render.mjs`.
- Pushing a folder whose `post.json` has `"publish": true` and no `published.json` triggers `.github/workflows/publish-instagram.yml`.
- Never push a post without the user's explicit approval in chat.
