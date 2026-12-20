"""End-to-end check against a running service with real models.

Usage: python tests/live_check.py https://YOUR-SPACE.hf.space
Uses a public-domain NASA portrait, plus InsightFace's sample group photo.
"""
import base64, json, os, pathlib, sys, time, urllib.error, urllib.request

import cv2
import numpy as np

BASE = sys.argv[1].rstrip("/")
env = pathlib.Path(__file__).resolve().parent.parent / ".env.local"
KEY = os.environ.get("ML_SERVICE_KEY") or next(
    l.split("=", 1)[1].strip() for l in env.read_text().splitlines() if l.startswith("ML_SERVICE_KEY="))


def call(path, body=None):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body else None,
                                 headers={"X-Service-Key": KEY, "Content-Type": "application/json"})
    t = time.time()
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            out = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"{path}: HTTP {e.code} {e.read()[:300]}")
    print(f"{path}: {time.time() - t:.2f}s")
    return out


def b64(img):
    return base64.b64encode(cv2.imencode(".jpg", img)[1]).decode()


SAMPLES = {
    "astronaut.png": "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.0/skimage/data/astronaut.png",
    "t1.jpg": "https://raw.githubusercontent.com/deepinsight/insightface/master/python-package/insightface/data/images/t1.jpg",
}


def sample(name):
    path = pathlib.Path(__file__).resolve().parent.parent / "models" / name  # git-ignored
    if not path.exists():
        path.parent.mkdir(exist_ok=True)
        urllib.request.urlretrieve(SAMPLES[name], path)
    return cv2.imread(str(path))


portrait, group = sample("astronaut.png"), sample("t1.jpg")

print("health", call("/health"))
one = call("/v1/faces/embed", {"image_b64": b64(portrait)})
assert one["faces_count"] == 1 and len(one["embedding"]) == 512
many = call("/v1/faces/embed", {"image_b64": b64(group)})
assert many["faces_count"] > 1 and many["embedding"] is None
none = call("/v1/faces/embed", {"image_b64": b64(np.full((300, 300, 3), 200, np.uint8))})
assert none["faces_count"] == 0 and not none["face_found"]

selfie = cv2.convertScaleAbs(cv2.flip(cv2.resize(portrait, None, fx=0.7, fy=0.7), 1), alpha=0.8)
random = np.random.default_rng(0).normal(size=512).tolist()
v = call("/v1/verify", {"selfie_b64": b64(selfie), "claimed_age": 30, "claimed_gender": "female",
                        "photos": [{"photo_id": "same", "embedding": one["embedding"]},
                                   {"photo_id": "random", "embedding": random}]})
print("verify", v)
assert v["similarities"]["same"] > 0.5 > 0.3 > v["similarities"]["random"] and v["matched_count"] == 1

texts = ["Loves quiet bookshops and long chats over chai.", "Happiest reading with a cup of tea and good conversation.",
         "Lives for football, loud music and big crowds."]
e = np.array(call("/v1/text/embed", {"texts": texts})["embeddings"])
print("text similarity: alike %.3f, unlike %.3f" % (e[0] @ e[1], e[0] @ e[2]))
assert e.shape == (3, 768) and e[0] @ e[1] > e[0] @ e[2]
print("ALL CHECKS PASSED")
