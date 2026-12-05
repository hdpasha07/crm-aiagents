"""Central LLM configuration: local Ollama first, Gemini on local-call failure."""

import logging
import os
from typing import Optional

from dotenv import load_dotenv
from langchain_core.runnables import RunnableLambda

load_dotenv()

logger = logging.getLogger(__name__)

def _enabled(value: Optional[str], default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _logged_gemini(gemini_llm, model_name: str, reason: str):
    def invoke(input, config=None):
        logger.info("CRM LLM provider=Gemini model=%s (%s)", model_name, reason)
        return gemini_llm.invoke(input, config=config)

    return RunnableLambda(invoke)


def get_llm(
    model: Optional[str] = None,
    temperature: float = 0,
    gemini_api_key: Optional[str] = None,
):
    """Build the configured chat model, preferring local Ollama.

    Gemini is only invoked as a fallback when a local invocation raises an
    exception. A successful but low-quality local answer does not trigger a
    fallback automatically.
    """
    use_local = _enabled(os.getenv("USE_LOCAL_LLM"), default=True)
    gemini_key = gemini_api_key or os.getenv("GEMINI_API_KEY")
    gemini_model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    gemini_llm = None
    if gemini_key:
        try:
            from langchain_google_genai import ChatGoogleGenerativeAI

            gemini_llm = ChatGoogleGenerativeAI(
                model=gemini_model,
                temperature=temperature,
                google_api_key=gemini_key,
            )
        except Exception as exc:
            logger.warning("Gemini fallback is unavailable: %s", exc)

    if use_local:
        local_model = model or os.getenv("LOCAL_LLM_MODEL", "qwen-crm:latest")
        try:
            from langchain_openai import ChatOpenAI

            local_llm = ChatOpenAI(
                base_url=os.getenv("LOCAL_LLM_URL", "http://localhost:11434/v1"),
                api_key=os.getenv("LOCAL_LLM_API_KEY", "ollama"),
                model=local_model,
                temperature=temperature,
                timeout=float(os.getenv("LOCAL_LLM_TIMEOUT", "30")),
            )
        except Exception as exc:
            if gemini_llm is not None:
                logger.warning("Local LLM could not be initialized; using Gemini fallback: %s", exc)
                return _logged_gemini(gemini_llm, gemini_model, "Ollama initialization failed")
            raise RuntimeError("The local LLM could not be initialized and no Gemini fallback is configured.") from exc

        def invoke_local_first(input, config=None):
            try:
                response = local_llm.invoke(input, config=config)
            except Exception as exc:
                if gemini_llm is None:
                    logger.exception(
                        "CRM LLM provider=Ollama failed and Gemini backup is not configured"
                    )
                    raise
                logger.warning(
                    "CRM LLM provider=Ollama failed (%s); switching to Gemini model=%s",
                    type(exc).__name__,
                    gemini_model,
                )
                response = gemini_llm.invoke(input, config=config)
                logger.info("CRM LLM provider=Gemini model=%s (fallback)", gemini_model)
                return response

            logger.info("CRM LLM provider=Ollama model=%s", local_model)
            return response

        return RunnableLambda(invoke_local_first)

    if gemini_llm is not None:
        return _logged_gemini(gemini_llm, gemini_model, "USE_LOCAL_LLM=false")

    raise ValueError(
        "No LLM is configured. Enable Ollama with USE_LOCAL_LLM=true or set GEMINI_API_KEY."
    )
