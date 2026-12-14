"""
LLM client (Google Gemini over REST).

GenAI concepts demonstrated here:
  * Calling a hosted foundation model through an API
  * Sampling parameters (temperature, max output tokens)
  * System instructions (role prompting)
  * Structured output (JSON mode + schema validation by the caller)
  * Reliability: timeouts, retries with back-off, graceful offline fallback
"""
from __future__ import annotations

import json
import logging
import re
import time
from typing import Any, Dict, List, Optional

import httpx

from app.core.config import settings

logger = logging.getLogger("genai.llm")

GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta"


class LLMUnavailable(Exception):
    """Raised when no API key is configured or the provider keeps failing."""


class LLMClient:
    def __init__(self) -> None:
        self.last_error: Optional[str] = None

    # ---- status ----
    @property
    def available(self) -> bool:
        return bool(settings.GEMINI_API_KEY)

    @property
    def model(self) -> str:
        return settings.GEMINI_MODEL

    # ---- low level ----
    def _post(self, path: str, payload: Dict[str, Any], retries: int = 2) -> Dict[str, Any]:
        if not self.available:
            raise LLMUnavailable("GEMINI_API_KEY is not set")
        url = f"{GEMINI_BASE}/{path}"
        headers = {"x-goog-api-key": settings.GEMINI_API_KEY or "", "Content-Type": "application/json"}
        last: Optional[Exception] = None
        for attempt in range(retries + 1):
            try:
                with httpx.Client(timeout=settings.LLM_TIMEOUT_SECONDS) as client:
                    resp = client.post(url, headers=headers, json=payload)
                if resp.status_code == 429 or resp.status_code >= 500:
                    raise httpx.HTTPStatusError("retryable", request=resp.request, response=resp)
                resp.raise_for_status()
                self.last_error = None
                return resp.json()
            except Exception as exc:  # noqa: BLE001 - we re-raise as LLMUnavailable below
                last = exc
                self.last_error = f"{type(exc).__name__}: {exc}"
                logger.warning("LLM call failed (attempt %s): %s", attempt + 1, self.last_error)
                time.sleep(0.8 * (attempt + 1))
        raise LLMUnavailable(self.last_error or "unknown LLM error") from last

    # ---- text generation ----
    def generate(
        self,
        prompt: str,
        system: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        json_mode: bool = False,
    ) -> str:
        contents: List[Dict[str, Any]] = []
        for turn in history or []:
            role = "user" if turn["role"] == "user" else "model"
            contents.append({"role": role, "parts": [{"text": turn["content"]}]})
        contents.append({"role": "user", "parts": [{"text": prompt}]})

        gen_cfg: Dict[str, Any] = {
            "temperature": settings.LLM_TEMPERATURE if temperature is None else temperature,
            "maxOutputTokens": max_tokens or settings.LLM_MAX_OUTPUT_TOKENS,
        }
        if json_mode:
            gen_cfg["responseMimeType"] = "application/json"

        # Gemini 2.5 Flash spends part of maxOutputTokens on hidden "thinking", which can leave
        # little or no room for the answer. Tutor answers do not need it, so switch it off.
        if "flash" in settings.GEMINI_MODEL:
            gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}

        payload: Dict[str, Any] = {"contents": contents, "generationConfig": gen_cfg}
        if system:
            payload["systemInstruction"] = {"parts": [{"text": system}]}

        path = f"models/{settings.GEMINI_MODEL}:generateContent"
        try:
            data = self._post(path, payload)
        except LLMUnavailable:
            if "thinkingConfig" not in gen_cfg:
                raise
            gen_cfg.pop("thinkingConfig")  # model may not support it: retry once without
            data = self._post(path, payload)
        try:
            parts = data["candidates"][0]["content"]["parts"]
            return "".join(p.get("text", "") for p in parts).strip()
        except (KeyError, IndexError, TypeError) as exc:
            raise LLMUnavailable(f"Unexpected LLM response shape: {data}") from exc

    # ---- structured output ----
    def generate_json(self, prompt: str, system: Optional[str] = None, **kwargs: Any) -> Any:
        """Ask for JSON and parse it (strips markdown fences if the model adds them)."""
        raw = self.generate(prompt, system=system, json_mode=True, temperature=kwargs.pop("temperature", 0.2), **kwargs)
        return parse_json_loose(raw)

    # ---- embeddings ----
    def embed(self, texts: List[str], task_type: str = "RETRIEVAL_DOCUMENT") -> List[List[float]]:
        model = settings.GEMINI_EMBEDDING_MODEL
        requests_payload = [
            {
                "model": f"models/{model}",
                "content": {"parts": [{"text": t}]},
                "taskType": task_type,
            }
            for t in texts
        ]
        out: List[List[float]] = []
        for i in range(0, len(requests_payload), 90):  # API batch limit is 100
            data = self._post(f"models/{model}:batchEmbedContents", {"requests": requests_payload[i : i + 90]})
            out.extend(e["values"] for e in data["embeddings"])
        return out


def parse_json_loose(raw: str) -> Any:
    text = raw.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.IGNORECASE)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"(\{.*\}|\[.*\])", text, flags=re.DOTALL)
        if match:
            return json.loads(match.group(1))
        raise


llm_client = LLMClient()
