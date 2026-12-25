"""Publish approved carousel posts to Instagram via the Instagram Graph API.

Finds every posts/*/post.json with "publish": true and no published.json,
creates a carousel from its slide_XX.jpg files, publishes it, and writes
published.json next to it. Standard library only.

Env:
  IG_ACCESS_TOKEN   long-lived Instagram access token (required)
  IG_USER_ID        Instagram professional account user id (required)
  IG_GRAPH_HOST     optional override; by default graph.facebook.com for tokens
                    starting with "EAA", otherwise graph.instagram.com
  IG_API_VERSION    default v23.0
  IMAGE_BASE_URL    public base URL that serves the repo files; default is
                    https://raw.githubusercontent.com/$GITHUB_REPOSITORY/$GITHUB_SHA
                    (works only if the repo is public)
  POST_DIR          publish only this folder (e.g. posts/foo_2026-12-25)
  DRY_RUN=1         print what would happen, call nothing
"""
import glob
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

TOKEN = os.environ.get("IG_ACCESS_TOKEN", "").strip()
# Facebook-issued tokens (Unified / Facebook login, system-user) start with "EAA";
# Instagram-login tokens start with "IG". Pick the matching API host automatically.
HOST = os.environ.get("IG_GRAPH_HOST", "").strip() or (
    "graph.facebook.com" if TOKEN.startswith("EAA") else "graph.instagram.com"
)
VER = os.environ.get("IG_API_VERSION", "v23.0")
USER = os.environ.get("IG_USER_ID", "")
DRY = os.environ.get("DRY_RUN") == "1"
BASE = os.environ.get("IMAGE_BASE_URL") or "https://raw.githubusercontent.com/{}/{}".format(
    os.environ.get("GITHUB_REPOSITORY", ""), os.environ.get("GITHUB_SHA", "main")
)


def api(method, path, **params):
    params["access_token"] = TOKEN
    url = f"https://{HOST}/{VER}/{path}"
    data = None
    if method == "GET":
        url += "?" + urllib.parse.urlencode(params)
    else:
        data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(url, data=data, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        raise RuntimeError(f"{method} {path} -> HTTP {e.code}: {body}") from None


def wait_ready(container_id, timeout=300):
    start = time.time()
    while time.time() - start < timeout:
        status = api("GET", container_id, fields="status_code,status").get("status_code")
        if status == "FINISHED":
            return
        if status in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"container {container_id} status {status}")
        time.sleep(5)
    raise RuntimeError(f"container {container_id} not ready after {timeout}s")


def publish(folder):
    post = json.load(open(os.path.join(folder, "post.json"), encoding="utf-8"))
    slides = sorted(glob.glob(os.path.join(folder, "slide_*.jpg")))
    if not 2 <= len(slides) <= 10:
        raise RuntimeError(f"{folder}: need 2-10 slide_XX.jpg files, found {len(slides)}")
    caption = post.get("caption", "").strip()
    tags = " ".join(post.get("hashtags", []))
    if tags:
        caption = f"{caption}\n\n{tags}"
    if len(caption) > 2200:
        raise RuntimeError(f"{folder}: caption is {len(caption)} chars (max 2200)")

    urls = [f"{BASE}/{s.replace(os.sep, '/')}" for s in slides]
    print(f"\n== {folder}: {len(urls)} slides")
    if DRY:
        print("\n".join(urls))
        print("caption:\n" + caption)
        return

    children = []
    for u in urls:
        cid = api("POST", f"{USER}/media", image_url=u, is_carousel_item="true")["id"]
        print(f"  item container {cid} <- {u}")
        children.append(cid)
    for cid in children:
        wait_ready(cid)

    carousel = api("POST", f"{USER}/media", media_type="CAROUSEL",
                   children=",".join(children), caption=caption)["id"]
    print(f"  carousel container {carousel}")
    wait_ready(carousel)

    media_id = api("POST", f"{USER}/media_publish", creation_id=carousel)["id"]
    permalink = api("GET", media_id, fields="permalink").get("permalink", "")
    print(f"  PUBLISHED {media_id} {permalink}")

    with open(os.path.join(folder, "published.json"), "w", encoding="utf-8") as f:
        json.dump({"media_id": media_id, "permalink": permalink,
                   "published_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}, f, indent=2)


def main():
    if not DRY and not (TOKEN and USER):
        sys.exit("IG_ACCESS_TOKEN and IG_USER_ID must be set (GitHub repo secrets).")
    only = os.environ.get("POST_DIR", "").strip().rstrip("/")
    folders = [only] if only else sorted(os.path.dirname(p) for p in glob.glob("posts/*/post.json"))
    failed = 0
    for folder in folders:
        try:
            post = json.load(open(os.path.join(folder, "post.json"), encoding="utf-8"))
            if not post.get("publish") or os.path.exists(os.path.join(folder, "published.json")):
                continue
            publish(folder)
        except Exception as e:  # keep going with other posts
            failed += 1
            print(f"ERROR {folder}: {e}", file=sys.stderr)
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
