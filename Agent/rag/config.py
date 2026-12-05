import os
from pathlib import Path
from dotenv import load_dotenv

# Ensure environment variables are loaded
load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent.parent

# Local BGE embeddings use their own database so existing Gemini vectors are
# never mixed with 384-dimensional BGE vectors or overwritten during migration.
CHROMA_PERSIST_DIR = os.getenv(
    "LOCAL_CHROMA_PERSIST_DIR",
    os.getenv("CHROMA_PERSIST_DIR", str(BASE_DIR / "chroma_data_local")),
)
CHROMA_COLLECTION_NAME = os.getenv(
    "LOCAL_CHROMA_COLLECTION_NAME",
    "customer_support_policies_bge",
)
LOCAL_EMBEDDING_MODEL = os.getenv(
    "LOCAL_EMBEDDING_MODEL",
    "BAAI/bge-small-en-v1.5",
)
# Retained for callers that imported the old RAG configuration constants.
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
GEMINI_EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")

# Chunking & Retrieval Parameters
CHUNK_SIZE = int(os.getenv("RAG_CHUNK_SIZE", "600"))
CHUNK_OVERLAP = int(os.getenv("RAG_CHUNK_OVERLAP", "100"))
TOP_K_RESULTS = int(os.getenv("RAG_TOP_K", "4"))
RELEVANCE_THRESHOLD = float(os.getenv("RAG_RELEVANCE_THRESHOLD", "0.3"))

