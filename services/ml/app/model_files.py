"""Downloads the InsightFace model files once and caches them.

genderage.onnx (1.3 MB) only ships inside the 288 MB buffalo_l zip, so it is
read out of the remote zip with HTTP range requests instead of a full download.
"""
import io
import os
import pathlib
import urllib.request
import zipfile

RELEASE = "https://github.com/deepinsight/insightface/releases/download/v0.7"
MODEL_DIR = pathlib.Path(
    os.environ.get("MODEL_DIR") or pathlib.Path(__file__).resolve().parent.parent / "models"
)


class HttpFile(io.RawIOBase):
    """Minimal seekable read-only file over HTTP range requests."""

    def __init__(self, url: str):
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=30) as r:
            self.url, self.size = r.url, int(r.headers["Content-Length"])
        self.pos = 0

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=io.SEEK_SET):
        self.pos = offset + {io.SEEK_SET: 0, io.SEEK_CUR: self.pos, io.SEEK_END: self.size}[whence]
        return self.pos

    def readinto(self, buffer):
        end = min(self.pos + len(buffer), self.size)
        if end <= self.pos:
            return 0
        req = urllib.request.Request(self.url, headers={"Range": f"bytes={self.pos}-{end - 1}"})
        with urllib.request.urlopen(req, timeout=60) as r:
            if r.status != 206:
                raise OSError("server ignored the range request")
            data = r.read()
        buffer[: len(data)] = data
        self.pos += len(data)
        return len(data)


def _extract(pack: str, target: pathlib.Path, only: str | None = None) -> None:
    target.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BufferedReader(HttpFile(f"{RELEASE}/{pack}.zip"), 1 << 20)) as z:
        for info in z.infolist():
            name = pathlib.PurePosixPath(info.filename).name
            if not name.endswith(".onnx") or (only and name != only):
                continue
            part = target / f"{name}.part"
            part.write_bytes(z.read(info))  # zipfile checks the CRC
            part.replace(target / name)


def ensure_face_pack(pack: str) -> pathlib.Path:
    target = MODEL_DIR / pack
    if len(list(target.glob("*.onnx"))) < 2:  # detector + recogniser
        _extract(pack, target)
    return target


def ensure_genderage() -> pathlib.Path:
    path = MODEL_DIR / "genderage" / "genderage.onnx"
    if not path.exists():
        _extract("buffalo_l", path.parent, only="genderage.onnx")
    return path
