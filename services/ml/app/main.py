"""Brewmance ML service. Stateless: images and results are never stored."""
import logging
import threading
from contextlib import asynccontextmanager
from typing import Annotated, Literal

import numpy as np
from fastapi import APIRouter, Depends, FastAPI, HTTPException
from pydantic import BaseModel, Field, model_validator

from .auth import require_service_key
from .faces import FACE_PACK, FaceEngine, ImageError, image_from_b64, image_from_url
from .text import EMBED_MODEL, TextEngine

log = logging.getLogger("brewmance-ml")

engines: dict = {}
status = {"faces": "loading", "text": "loading"}
_started = threading.Event()


def _load(name: str, factory) -> None:
    try:
        engines[name] = factory()
        status[name] = "ready"
    except Exception:
        status[name] = "failed"
        log.exception("Could not load the %s models", name)


def start_loading() -> None:
    """Load models in the background so /health answers while the Space wakes."""
    if _started.is_set():
        return
    _started.set()
    for name, factory in (("faces", FaceEngine), ("text", TextEngine)):
        threading.Thread(target=_load, args=(name, factory), daemon=True).start()


def engine(name: str):
    if name not in engines:
        raise HTTPException(503, f"The {name} models are {status[name]}")
    return engines[name]


ImageB64 = Annotated[str, Field(min_length=1, max_length=8_500_000)]
Embedding = Annotated[list[float], Field(min_length=512, max_length=512)]


class FaceEmbedIn(BaseModel):
    image_url: str | None = Field(default=None, max_length=4000)
    image_b64: ImageB64 | None = None

    @model_validator(mode="after")
    def exactly_one(self):
        if (self.image_url is None) == (self.image_b64 is None):
            raise ValueError("Send exactly one of image_url or image_b64")
        return self


class PhotoIn(BaseModel):
    photo_id: str = Field(max_length=64)
    embedding: Embedding


class VerifyIn(BaseModel):
    selfie_b64: ImageB64
    photos: list[PhotoIn] = Field(max_length=6)
    claimed_age: int
    claimed_gender: Literal["male", "female"]
    # Optional so the threshold lives in one place (the web app's config).
    threshold: float = Field(default=0.40, ge=-1, le=1)


class TextEmbedIn(BaseModel):
    texts: list[Annotated[str, Field(min_length=1, max_length=8000)]] = Field(
        min_length=1, max_length=32
    )


router = APIRouter()
secured = [Depends(require_service_key)]


@router.get("/health")
def health():
    return {
        "ok": all(s == "ready" for s in status.values()),
        "models": {"faces": FACE_PACK, "text": EMBED_MODEL},
        "status": status,
    }


@router.post("/v1/faces/embed", dependencies=secured)
def embed_face(body: FaceEmbedIn):
    faces_engine = engine("faces")
    try:
        img = image_from_url(body.image_url) if body.image_url else image_from_b64(body.image_b64)
    except ImageError as e:
        raise HTTPException(422, str(e)) from e
    faces = faces_engine.detect(img)
    one = faces[0] if len(faces) == 1 else None  # profile photos need exactly one face
    return {
        "face_found": bool(faces),
        "faces_count": len(faces),
        "embedding": one.normed_embedding.tolist() if one is not None else None,
        "det_score": float(faces[0].det_score) if faces else None,
        "model": FACE_PACK,
    }


@router.post("/v1/verify", dependencies=secured)
def verify(body: VerifyIn):
    faces_engine = engine("faces")
    try:
        img = image_from_b64(body.selfie_b64)
    except ImageError as e:
        raise HTTPException(422, str(e)) from e
    faces = faces_engine.detect(img)
    result = {
        "similarities": {},
        "matched_count": 0,
        "est_age": None,
        "est_gender": None,
        "faces_count": len(faces),
        "model": FACE_PACK,
    }
    if len(faces) != 1:
        return result
    selfie = faces[0].normed_embedding
    for photo in body.photos:
        v = np.asarray(photo.embedding, dtype=np.float32)
        norm = float(np.linalg.norm(v))
        result["similarities"][photo.photo_id] = float(v @ selfie / norm) if norm else 0.0
    result["matched_count"] = sum(s >= body.threshold for s in result["similarities"].values())
    result["est_age"], result["est_gender"] = faces_engine.age_gender(img, faces[0])
    return result


@router.post("/v1/text/embed", dependencies=secured)
def embed_text(body: TextEmbedIn):
    return {"embeddings": engine("text").embed(body.texts), "model": EMBED_MODEL}


@asynccontextmanager
async def lifespan(_: FastAPI):
    start_loading()
    yield


app = FastAPI(title="Brewmance ML", lifespan=lifespan)
app.include_router(router)
