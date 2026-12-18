"""Face detection, 512-d embeddings, and age/gender estimates. Stateless."""
import base64
import binascii
import os
import urllib.parse
import urllib.request

import cv2
import numpy as np

from .model_files import ensure_face_pack, ensure_genderage

MAX_IMAGE_BYTES = 6 * 1024 * 1024
MAX_PIXELS = 40_000_000
FACE_PACK = os.environ.get("FACE_PACK", "buffalo_sc")
# Photos are only ever fetched from Supabase Storage signed URLs.
ALLOWED_HOST_SUFFIX = os.environ.get("IMAGE_HOST_SUFFIX", ".supabase.co")


class ImageError(ValueError):
    """The supplied image can't be used; the message is safe to return."""


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def decode_image(data: bytes) -> np.ndarray:
    if not data or len(data) > MAX_IMAGE_BYTES:
        raise ImageError("Image is empty or larger than 6 MB")
    try:
        img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    except cv2.error:
        img = None
    if img is None:
        raise ImageError("Could not read the image")
    if img.shape[0] * img.shape[1] > MAX_PIXELS:
        raise ImageError("Image dimensions are too large")
    return img


def image_from_b64(value: str) -> np.ndarray:
    if value.startswith("data:"):
        value = value.partition(",")[2]
    try:
        return decode_image(base64.b64decode(value, validate=True))
    except binascii.Error as e:
        raise ImageError("Invalid base64 image") from e


def image_from_url(url: str) -> np.ndarray:
    parts = urllib.parse.urlsplit(url)
    if parts.scheme != "https" or not (parts.hostname or "").endswith(ALLOWED_HOST_SUFFIX):
        raise ImageError("image_url must be a Supabase Storage URL")
    try:
        with urllib.request.build_opener(_NoRedirect).open(url, timeout=20) as r:
            data = r.read(MAX_IMAGE_BYTES + 1)
    except OSError as e:
        raise ImageError("Could not download the image") from e
    return decode_image(data)


class FaceEngine:
    def __init__(self):
        from insightface.app import FaceAnalysis
        from insightface.model_zoo import get_model

        cpu = ["CPUExecutionProvider"]
        self.analysis = FaceAnalysis(name=str(ensure_face_pack(FACE_PACK)), providers=cpu)
        self.analysis.prepare(ctx_id=-1, det_size=(640, 640))
        self.genderage = get_model(str(ensure_genderage()), providers=cpu)
        self.genderage.prepare(ctx_id=-1)

    def detect(self, img: np.ndarray) -> list:
        """Faces, largest first."""
        faces = self.analysis.get(img)
        return sorted(
            faces,
            key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]),
            reverse=True,
        )

    def age_gender(self, img: np.ndarray, face) -> tuple[int, str]:
        gender, age = self.genderage.get(img, face)
        return int(age), "male" if int(gender) == 1 else "female"
