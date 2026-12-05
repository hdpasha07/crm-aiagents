from typing import List

from chromadb.api.types import Documents, EmbeddingFunction, Embeddings
from sentence_transformers import SentenceTransformer

from .config import LOCAL_EMBEDDING_MODEL


class BGEEmbeddingFunction(EmbeddingFunction[Documents]):
    """Chroma embedding function backed by the local BGE-small model."""

    def __init__(self, model_name: str = LOCAL_EMBEDDING_MODEL):
        self.model_name = model_name
        self._model = SentenceTransformer(model_name, device="cpu")

    def __call__(self, input: Documents) -> Embeddings:
        if not input:
            return []
        vectors = self._model.encode(
            list(input),
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return [list(map(float, row)) for row in vectors]


# Kept as an import alias for callers using the old public name.
GeminiEmbeddingFunction = BGEEmbeddingFunction

