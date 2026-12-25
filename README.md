# SocialMedia – Instagram carousel + Reel pipeline

```
/carousel <topic>  ->  Claude writes post.json + renders 5-7 JPEG slides
       you approve  ->  Claude commits posts/<topic>_<date>/ and pushes
          git push  ->  GitHub Action publishes the carousel to Instagram
                        and commits back published.json (permalink)
```

## Daily use
1. Open this folder in Claude Code.
2. Type `/carousel <topic>` (e.g. `/carousel 5 lessons from scaling a data team`).
3. Review the slides and caption Claude shows you. Ask for changes or say "approve".
4. Claude commits and pushes. Watch it go live under **Actions** -> *Publish to Instagram*.

### Reels
Type `/reel <topic>` instead. Claude writes a 15-40s scene script, renders an animated 9:16 MP4
(`reels/<topic>_<date>/reel.mp4` + `cover.jpg`), shows it to you, and on approval pushes it; the same Action
publishes it as a Reel (also shared to your feed). Optional background music: drop a royalty-free MP3 you have
rights to into `assets/music/` and ask Claude to use it; otherwise the Reel has a silent audio track.

Change the look in `brand.json` (handle, colors, fonts) or `scripts/render.mjs` (layout).

## One-time setup

### 1. Instagram account
- Switch your Instagram account to a **Professional** account (Creator or Business): Instagram app -> Settings -> Account type and tools.

### 2. Meta developer app + token (Instagram API with Instagram Login)
1. Go to https://developers.facebook.com/apps -> **Create app** -> use case **"Manage messaging & content on Instagram"**.
2. In the app: **Instagram -> API setup with Instagram login**.
3. Under *Generate access tokens*, **Add account** and sign in with your Instagram account. Grant `instagram_business_basic` and `instagram_business_content_publish`.
4. Click **Generate token**. Copy the token (it's long-lived, ~60 days). The page also shows your **Instagram user ID** (or get it from `https://graph.instagram.com/me?fields=user_id,username&access_token=<TOKEN>`).
5. While the app is in Development mode it can publish to accounts that have a role on the app (yours does) – no App Review needed for your own account.

> The publish script picks the API host from the token: tokens starting with `EAA` (Unified login / system-user / Facebook login) use `graph.facebook.com`, others use `graph.instagram.com`. Override with a repo **variable** `IG_GRAPH_HOST` only if needed. Unified-login system-user tokens never expire.

### 3. GitHub repo secrets
Repo -> Settings -> Secrets and variables -> Actions -> **New repository secret**:
- `IG_ACCESS_TOKEN` – the token from step 2
- `IG_USER_ID` – your Instagram user ID

Also: Settings -> Actions -> General -> Workflow permissions -> **Read and write permissions** (so the Action can commit `published.json`).

### 4. Images must be publicly reachable
Instagram downloads each slide from a URL. By default the Action uses
`https://raw.githubusercontent.com/<repo>/<commit>/posts/...`, which **only works if the repo is public**.
If you want the repo private, host the images elsewhere and set a repo **variable** `IMAGE_BASE_URL` to a base URL that mirrors the repo layout.

### 5. Test without posting
Actions -> *Publish to Instagram* -> **Run workflow** -> tick *Dry run*.

## Token renewal
The system-user token from *API setup with Unified login* never expires - nothing to do. If you ever switch to an
Instagram-login token (starts with `IG`), it expires after ~60 days. Refresh before then by opening
`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=<TOKEN>`
and updating the `IG_ACCESS_TOKEN` secret with the new value.

## Limits to know
- 2-10 images per carousel (we use 5-7), JPEG, 4:5 portrait (1080x1350).
- Reels: MP4 H.264/AAC, 9:16 (1080x1920), 3s-15min (we keep 15-40s). Instagram takes 1-3 min to process before publishing.
- Each Reel MP4 (~5 MB) is committed to the repo; if the repo grows large over time, prune old `reel.mp4` files after publishing.
- Caption max 2,200 characters, max 30 hashtags.
- Max 100 API-published posts per 24 hours.
