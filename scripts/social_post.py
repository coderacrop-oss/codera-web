"""Schedule Codera Page posts from social/queue.json via the Meta Graph API.

Images come from the encrypted media plan files (plan/data/<slug>/img_*.bin),
decrypted in the runner with MEDIA_PLAN_KEY, so no plain images live in the repo.

Facebook: photos are uploaded unpublished, then one feed post is created with
scheduled_publish_time, so Facebook itself publishes it and it shows in the
Business Suite planner.
Instagram: the API cannot schedule ahead, so the workflow runs every 15 min and
publishes the carousel once its time has come (within MAX_LATE_MIN).

State (what is done) is written to social/state.json and committed back.
"""
import base64, json, os, sys, time, datetime as dt
import urllib.request, urllib.parse
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

API = "https://graph.facebook.com/" + os.environ.get("GRAPH_VERSION", "v24.0")
TOKEN = os.environ["META_PAGE_TOKEN"]
KEY = AESGCM(base64.b64decode(os.environ["MEDIA_PLAN_KEY"].strip()))
PAGE_ID = os.environ.get("PAGE_ID", "1426249720560934")
DRY = os.environ.get("DRY_RUN") == "1"
MAX_LATE_MIN = 120
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def call(path, params=None, files=None, method="POST"):
    params = dict(params or {}, access_token=TOKEN)
    url = API + "/" + path
    if method == "GET":
        req = urllib.request.Request(url + "?" + urllib.parse.urlencode(params))
    elif files:
        b = "----codera" + str(time.time_ns())
        body = b""
        for k, v in params.items():
            body += f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
        for k, (name, data) in files.items():
            body += (f'--{b}\r\nContent-Disposition: form-data; name="{k}"; filename="{name}"\r\n'
                     f"Content-Type: image/jpeg\r\n\r\n").encode() + data + b"\r\n"
        body += f"--{b}--\r\n".encode()
        req = urllib.request.Request(url, data=body, headers={"Content-Type": "multipart/form-data; boundary=" + b})
    else:
        req = urllib.request.Request(url, data=urllib.parse.urlencode(params).encode(), method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Graph API error on {path}: {e.code} {e.read().decode()[:500]}")


def image(path):
    b = open(os.path.join(ROOT, path), "rb").read()
    return KEY.decrypt(b[:12], b[12:], None)


def when(item):
    return dt.datetime.fromisoformat(item["at"])  # e.g. 2026-12-02T19:00:00+07:00


def fb_schedule(item, st):
    ts = int(when(item).timestamp())
    if ts < time.time() + 15 * 60:
        print(item["id"], "fb: too close or past, skipped"); return
    if item.get("replace_scheduled_prefix"):
        sched = call(f"{PAGE_ID}/scheduled_posts", {"fields": "id,message"}, method="GET").get("data", [])
        for p in sched:
            if (p.get("message") or "").startswith(item["replace_scheduled_prefix"]):
                print(item["id"], "fb: removing old scheduled post", p["id"])
                if not DRY: call(p["id"], method="DELETE")
    ids = []
    for i, path in enumerate(item["images"]):
        if DRY: ids.append(f"dry{i}"); continue
        r = call(f"{PAGE_ID}/photos", {"published": "false", "temporary": "true"},
                 files={"source": (os.path.basename(path) + ".jpg", image(path))})
        ids.append(r["id"])
    params = {"message": item["caption"], "published": "false", "scheduled_publish_time": ts}
    for i, pid in enumerate(ids):
        params[f"attached_media[{i}]"] = json.dumps({"media_fbid": pid})
    r = {"id": "dry"} if DRY else call(f"{PAGE_ID}/feed", params)
    st["fb"] = {"post_id": r["id"], "photo_ids": ids, "scheduled_for": item["at"]}
    print(item["id"], "fb: scheduled", r["id"], item["at"])


def ig_publish(item, st):
    now = dt.datetime.now(dt.timezone.utc)
    t = when(item)
    if now < t: return
    if (now - t).total_seconds() > MAX_LATE_MIN * 60:
        print(item["id"], "ig: missed window, not posting late"); st["ig"] = {"skipped": "late"}; return
    ig = call(PAGE_ID, {"fields": "instagram_business_account"}, method="GET")["instagram_business_account"]["id"]
    urls = []
    for pid in st.get("fb", {}).get("photo_ids", []):
        imgs = call(pid, {"fields": "images"}, method="GET")["images"]
        urls.append(max(imgs, key=lambda x: x["width"])["source"])
    if not urls: raise SystemExit(item["id"] + " ig: no uploaded photos to use")
    if DRY: print(item["id"], "ig: would publish", len(urls)); return
    kids = [call(f"{ig}/media", {"image_url": u, "is_carousel_item": "true"})["id"] for u in urls]
    c = call(f"{ig}/media", {"media_type": "CAROUSEL", "children": ",".join(kids), "caption": item["caption"]})["id"]
    for _ in range(20):
        if call(c, {"fields": "status_code"}, method="GET").get("status_code") == "FINISHED": break
        time.sleep(6)
    r = call(f"{ig}/media_publish", {"creation_id": c})
    st["ig"] = {"media_id": r["id"], "published_at": now.isoformat()}
    print(item["id"], "ig: published", r["id"])


def main():
    q = json.load(open(os.path.join(ROOT, "social/queue.json")))
    sp = os.path.join(ROOT, "social/state.json")
    state = json.load(open(sp)) if os.path.exists(sp) else {}
    for item in q["posts"]:
        st = state.setdefault(item["id"], {})
        if "fb" in item["channels"] and "fb" not in st: fb_schedule(item, st)
        if "ig" in item["channels"] and "ig" not in st and "fb" in st: ig_publish(item, st)
    if not DRY:
        json.dump(state, open(sp, "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
