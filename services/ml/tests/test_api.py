"""Fast tests with fake models."""
import base64
from types import SimpleNamespace

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import main

KEY = {"X-Service-Key": "test-key"}
UNIT = np.eye(512, dtype=np.float32)


def face(i=0):
    return SimpleNamespace(normed_embedding=UNIT[i], det_score=0.9, bbox=[0, 0, 10, 10])


class FakeFaces:
    faces = [face()]

    def detect(self, img):
        return self.faces

    def age_gender(self, img, f):
        return 24, "female"


class FakeText:
    def embed(self, texts):
        return [[0.0] * 768 for _ in texts]


@pytest.fixture
def fakes(monkeypatch):
    monkeypatch.setenv("ML_SERVICE_KEY", "test-key")
    f = FakeFaces()
    monkeypatch.setattr(main, "engines", {"faces": f, "text": FakeText()})
    return f


client = TestClient(main.app)  # no context manager: real models are not loaded
IMG = base64.b64encode(cv2.imencode(".jpg", np.zeros((20, 20, 3), np.uint8))[1]).decode()


def verify_body(**extra):
    photos = [{"photo_id": str(i), "embedding": UNIT[i].tolist()} for i in (0, 0, 1)]
    for n, p in enumerate(photos):
        p["photo_id"] = f"p{n}"
    return {"selfie_b64": IMG, "photos": photos, "claimed_age": 24, "claimed_gender": "female", **extra}


@pytest.mark.parametrize("path", ["/v1/faces/embed", "/v1/verify", "/v1/text/embed"])
@pytest.mark.parametrize("headers", [{}, {"X-Service-Key": "wrong"}])
def test_key_required(fakes, path, headers):
    assert client.post(path, json={}, headers=headers).status_code == 401


def test_unset_key_never_allows_access(fakes, monkeypatch):
    monkeypatch.setenv("ML_SERVICE_KEY", "")
    assert client.post("/v1/text/embed", json={"texts": ["a"]}, headers={"X-Service-Key": ""}).status_code == 503


def test_health_is_public():
    assert client.get("/health").status_code == 200


def test_embed_one_face(fakes):
    r = client.post("/v1/faces/embed", json={"image_b64": IMG}, headers=KEY).json()
    assert r["faces_count"] == 1 and len(r["embedding"]) == 512


@pytest.mark.parametrize("n", [0, 2])
def test_embed_refuses_zero_or_many_faces(fakes, n):
    fakes.faces = [face()] * n
    r = client.post("/v1/faces/embed", json={"image_b64": IMG}, headers=KEY).json()
    assert r["faces_count"] == n and r["embedding"] is None


@pytest.mark.parametrize("url", ["http://x.supabase.co/a", "https://evil.com/a", "https://x.supabase.co.evil.com/a", "file:///etc/passwd"])
def test_embed_only_fetches_supabase(fakes, url):
    assert client.post("/v1/faces/embed", json={"image_url": url}, headers=KEY).status_code == 422


def test_bad_image(fakes):
    for bad in ("not base64!", base64.b64encode(b"nope").decode()):
        assert client.post("/v1/faces/embed", json={"image_b64": bad}, headers=KEY).status_code == 422


def test_verify_counts_matches(fakes):
    r = client.post("/v1/verify", json=verify_body(), headers=KEY).json()
    assert r["matched_count"] == 2
    assert r["similarities"] == {"p0": 1.0, "p1": 1.0, "p2": 0.0}
    assert (r["est_age"], r["est_gender"]) == (24, "female")


def test_verify_needs_exactly_one_face(fakes):
    fakes.faces = [face(), face(1)]
    r = client.post("/v1/verify", json=verify_body(), headers=KEY).json()
    assert r["faces_count"] == 2 and r["est_age"] is None and r["matched_count"] == 0


def test_models_still_loading(fakes, monkeypatch):
    monkeypatch.setattr(main, "engines", {})
    assert client.post("/v1/text/embed", json={"texts": ["a"]}, headers=KEY).status_code == 503
