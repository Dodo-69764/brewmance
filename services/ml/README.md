# services/ml

Stateless FastAPI service for face matching, age/gender estimates and text embeddings. Endpoints are in `docs/05-verification.md`. Images are never stored.

## Run locally (Python 3.11 or 3.12)
1. Create `.venv` and run `pip install -r requirements.txt`.
2. Put `ML_SERVICE_KEY`, `HF_TOKEN`, `FACE_PACK` and `EMBED_MODEL` in `.env.local`.
3. Run `uvicorn app.main:app --port 7860 --env-file .env.local`. Models download on first start.

## Deploy to Hugging Face
1. Accept the EmbeddingGemma licence on its Hugging Face model page.
2. Create a public **Gradio** Space on free ZeroGPU.
3. Put a write token in `.env.deploy.local` as `HF_WRITE_TOKEN=...`.
4. From the repo root, run `python scripts/deploy_space.py owner/space`. It uploads the code and sets the Space secrets.

The Space sleeps when idle. Open `/health` before a demo and wait for `"ok": true`.

## Tests
- `python -m pytest tests/test_api.py`: fast, uses fake models.
- `python tests/live_check.py https://YOUR-SPACE.hf.space`: real models on the running service.
