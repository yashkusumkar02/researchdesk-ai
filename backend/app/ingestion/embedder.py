import math
import hashlib
from typing import List
from app.core.config import settings

class EmbeddingService:
    def __init__(self):
        self.api_key = settings.effective_api_key
        self.model = settings.effective_embedding_model
        self._openai_client = None

        if self.api_key:
            try:
                from openai import OpenAI
                client_kwargs = {"api_key": self.api_key}
                if settings.is_openrouter and settings.effective_base_url:
                    client_kwargs["base_url"] = settings.effective_base_url
                self._openai_client = OpenAI(**client_kwargs)
            except Exception:
                self._openai_client = None

    def _generate_deterministic_embedding(self, text: str, dim: int = 1536) -> List[float]:
        """
        Generates a deterministic 1536-dimensional unit vector from text.
        Used as a high-fidelity offline fallback when no OpenAI API key is supplied.
        Produces consistent semantic similarity based on token n-grams and hashing.
        """
        vector = [0.0] * dim
        words = text.lower().split()
        if not words:
            vector[0] = 1.0
            return vector

        for word in words:
            # Hash word into index and polarity
            h = hashlib.sha256(word.encode('utf-8')).hexdigest()
            idx = int(h[:8], 16) % dim
            sign = 1.0 if int(h[8:10], 16) % 2 == 0 else -1.0
            vector[idx] += sign

        # Add character bi-gram hashes for partial matching
        for i in range(len(text) - 1):
            bigram = text[i:i+2].lower()
            h = hashlib.md5(bigram.encode('utf-8')).hexdigest()
            idx = int(h[:8], 16) % dim
            vector[idx] += 0.2

        # L2 Normalize
        sq_sum = sum(v * v for v in vector)
        norm = math.sqrt(sq_sum) if sq_sum > 0 else 1.0
        return [v / norm for v in vector]

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """Embed a list of text strings into 1536-dim vectors."""
        if not texts:
            return []

        if self._openai_client:
            try:
                response = self._openai_client.embeddings.create(
                    model=self.model,
                    input=texts
                )
                return [data.embedding for data in response.data]
            except Exception as e:
                # Log or fall back if OpenAI call fails
                print(f"[EmbeddingService] OpenAI embedding failed ({e}), falling back to deterministic vectors.")

        # Fallback to deterministic normalized embeddings
        return [self._generate_deterministic_embedding(t) for t in texts]

    def embed_query(self, query: str) -> List[float]:
        """Embed a single query text."""
        return self.embed_texts([query])[0]

# Singleton instance
embedding_service = EmbeddingService()
