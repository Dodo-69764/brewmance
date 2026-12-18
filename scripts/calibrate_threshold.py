"""Suggest FACE_MATCH_THRESHOLD from your own photos.

Usage (from services/ml, with its virtual environment):
    python ../../scripts/calibrate_threshold.py calibration_photos

Expects 2+ photos per person, in a folder per person or named by person:
    calibration_photos/person1/a.jpg   or   calibration_photos/person1_1.jpg
Photos stay on this computer. calibration_photos/ is git-ignored.
"""
import itertools
import pathlib
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "services" / "ml"))


def describe(label, scores):
    s = np.asarray(scores)
    print(f"{label:17} n={len(s):4}  min={s.min():.3f}  median={np.median(s):.3f}  max={s.max():.3f}")


def suggest(same, different):
    """Return (threshold, note). Just above the highest different-person score."""
    threshold = float(np.ceil((max(different) + 0.02) * 100) / 100)
    rejected = float(np.mean(np.asarray(same) < threshold))
    return threshold, f"{rejected:.0%} of same-person pairs would fail at this value"


def main(folder):
    from app.faces import FaceEngine, ImageError, decode_image

    engine = FaceEngine()
    people = {}
    root = pathlib.Path(folder)
    for path in sorted(p for p in root.rglob("*") if p.is_file()):
        person = path.parent.name if path.parent != root else path.stem.rsplit("_", 1)[0]
        if path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            print(f"skipped {path}: use JPG, PNG or WebP")
            continue
        try:
            faces = engine.detect(decode_image(path.read_bytes()))
        except ImageError as e:
            print(f"skipped {path}: {e}")
            continue
        if len(faces) != 1:
            print(f"skipped {path}: found {len(faces)} faces, need exactly 1")
            continue
        people.setdefault(person, []).append(faces[0].normed_embedding)

    same = [float(a @ b) for v in people.values() for a, b in itertools.combinations(v, 2)]
    different = [float(a @ b) for x, y in itertools.combinations(people.values(), 2) for a in x for b in y]
    if not same or not different:
        sys.exit("Need at least 2 people, and at least one person with 2 usable photos.")
    describe("same person", same)
    describe("different people", different)
    threshold, note = suggest(same, different)
    print(f"\nSuggested FACE_MATCH_THRESHOLD={threshold:.2f}  ({note})")
    if len(different) < 50:
        print("Few comparisons: treat this as a rough guide and add more people if you can.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
