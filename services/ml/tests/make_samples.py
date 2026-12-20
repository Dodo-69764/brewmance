"""Makes test images in models/samples (git-ignored) for scripts/e2e_web.mjs.
Run tests/live_check.py once first: it downloads the two source images."""
import pathlib

import cv2
import numpy as np

root = pathlib.Path(__file__).resolve().parent.parent / "models"
out = root / "samples"
out.mkdir(parents=True, exist_ok=True)
face, group = cv2.imread(str(root / "astronaut.png")), cv2.imread(str(root / "t1.jpg"))
for name, img in {
    "photo1.jpg": face,
    "photo2.jpg": cv2.flip(cv2.resize(face, None, fx=0.8, fy=0.8), 1),
    "selfie.jpg": cv2.convertScaleAbs(face[0:330, 60:400], alpha=0.9),
    "group.jpg": group,
    "blank.jpg": np.full((400, 400, 3), 190, np.uint8),
}.items():
    cv2.imwrite(str(out / name), img)
