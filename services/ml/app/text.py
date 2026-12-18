"""768-d text embeddings with EmbeddingGemma."""
import os

EMBED_MODEL = os.environ.get("EMBED_MODEL", "google/embeddinggemma-300m")


class TextEngine:
    def __init__(self):
        from sentence_transformers import SentenceTransformer

        self.model = SentenceTransformer(
            EMBED_MODEL, device="cpu", token=os.environ.get("HF_TOKEN") or None
        )

    def embed(self, texts: list[str]) -> list[list[float]]:
        # STS = the model's prompt for symmetric text-to-text similarity.
        return self.model.encode(texts, prompt_name="STS", normalize_embeddings=True).tolist()
