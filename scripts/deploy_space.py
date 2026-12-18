"""Upload services/ml to the Hugging Face Space and sync its secrets.

Usage: python scripts/deploy_space.py [owner/space]
Reads services/ml/.env.local (ML_SERVICE_KEY, HF_TOKEN) and
services/ml/.env.deploy.local (HF_WRITE_TOKEN). Both are git-ignored.
"""
import base64
import json
import pathlib
import sys
import urllib.request

ML = pathlib.Path(__file__).resolve().parent.parent / "services" / "ml"
SPACE = sys.argv[1] if len(sys.argv) > 1 else "Dodo-69764/brewmance-ml"
README = """---
title: Brewmance ML
emoji: ☕
colorFrom: yellow
colorTo: red
sdk: gradio
sdk_version: 6.34.0
python_version: '3.12'
app_file: space.py
pinned: false
---

Stateless face and text model API for Brewmance (Team Cupid 2.0). Images are never stored.
"""


def read_env(name):
    lines = (ML / name).read_text(encoding="utf-8").splitlines()
    return dict(line.split("=", 1) for line in lines if "=" in line and not line.startswith("#"))


env = {k: v.strip() for k, v in (read_env(".env.local") | read_env(".env.deploy.local")).items()}


def post(path, data, content_type):
    req = urllib.request.Request(
        f"https://huggingface.co/api/spaces/{SPACE}{path}",
        data=data,
        headers={"Authorization": f"Bearer {env['HF_WRITE_TOKEN']}", "Content-Type": content_type},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.status


files = {"README.md": README.encode(), "space.py": (ML / "space.py").read_bytes(),
         "requirements.txt": (ML / "requirements.txt").read_bytes()}
files |= {f"app/{p.name}": p.read_bytes() for p in sorted((ML / "app").glob("*.py"))}

for key in ("ML_SERVICE_KEY", "HF_TOKEN"):
    post("/secrets", json.dumps({"key": key, "value": env[key]}).encode(), "application/json")

ops = [{"key": "header", "value": {"summary": "Deploy Brewmance ML service"}}]
for path, content in files.items():
    ops.append({"key": "file", "value": {"path": path, "encoding": "base64",
                                         "content": base64.b64encode(content).decode()}})
status = post("/commit/main", "\n".join(map(json.dumps, ops)).encode(), "application/x-ndjson")
print(f"Uploaded {len(files)} files to {SPACE} (HTTP {status})")
