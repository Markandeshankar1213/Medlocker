import os
from dotenv import load_dotenv

load_dotenv()

GENERIC_UNAVAILABLE_MSG = "AI summary is temporarily unavailable. Please try again later."

PLACEHOLDER_PREFIXES = (
    "AI summary placeholder",
    "AI summary is temporarily unavailable",
    "AI service temporarily unavailable",
    "Groq API key not set",
    "OpenAI API key not set",
)

_resolved_gemini_model: str | None = None


def is_valid_ai_summary(text: str) -> bool:
    """Return True only when text is a real generated summary, not a fallback/error."""
    if not text or not text.strip():
        return False
    return not text.strip().startswith(PLACEHOLDER_PREFIXES)


def generate_text(prompt: str, model: str = None) -> str:
    """Generate text from the configured LLM provider."""
    provider = os.getenv("LLM_PROVIDER", "gemini").lower()  # gemini, groq, openai
    try:
        if provider == "groq":
            return _groq_generate(prompt, model or os.getenv("GROQ_MODEL", "llama-3.1-8b-instant"))
        elif provider == "openai":
            return _openai_generate(prompt, model or os.getenv("OPENAI_MODEL", "gpt-4o-mini"))
        else:  # default to gemini
            return _gemini_generate(prompt, model or os.getenv("GEMINI_MODEL", "gemini-2.5-flash"))
    except Exception as e:
        print(f"[AI ERROR] provider={provider} error={type(e).__name__}: {e}")
        return GENERIC_UNAVAILABLE_MSG


def _pick_gemini_model(httpx_mod, api_key: str) -> str | None:
    """Discover an active generateContent model (preferring flash variants)."""
    resp = httpx_mod.get(
        "https://generativelanguage.googleapis.com/v1beta/models",
        headers={"x-goog-api-key": api_key},
        timeout=10.0,
    )
    resp.raise_for_status()
    models = resp.json().get("models", [])
    candidates = [
        m["name"].removeprefix("models/")
        for m in models
        if "generateContent" in m.get("supportedGenerationMethods", [])
    ]
    flash = [name for name in candidates if "flash" in name.lower()]
    if flash:
        # Prefer stable flash names over experimental/preview ones if available
        stable_flash = [
            name for name in flash
            if "preview" not in name.lower() and "exp" not in name.lower()
        ]
        return (stable_flash or flash)[0]
    return candidates[0] if candidates else None


def _call_gemini(httpx_mod, api_key: str, model: str, prompt: str):
    return httpx_mod.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        headers={"x-goog-api-key": api_key},
        json={"contents": [{"parts": [{"text": prompt}]}]},
        timeout=15.0,
    )


def _gemini_generate(prompt: str, model: str = "gemini-2.5-flash") -> str:
    global _resolved_gemini_model
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key.startswith("your-"):
        print("[AI WARNING] Missing GEMINI_API_KEY configuration.")
        return GENERIC_UNAVAILABLE_MSG

    import httpx

    target_model = _resolved_gemini_model or model
    response = _call_gemini(httpx, api_key, target_model, prompt)

    if response.status_code == 404:
        discovered = _pick_gemini_model(httpx, api_key)
        if discovered and discovered != target_model:
            _resolved_gemini_model = discovered
            response = _call_gemini(httpx, api_key, discovered, prompt)

    response.raise_for_status()
    data = response.json()
    return data["candidates"][0]["content"]["parts"][0]["text"].strip()


def _groq_generate(prompt: str, model: str) -> str:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key or api_key.startswith("your-"):
        print("[AI WARNING] Missing GROQ_API_KEY configuration.")
        return GENERIC_UNAVAILABLE_MSG
    from groq import Groq
    client = Groq(api_key=api_key)
    chat_completion = client.chat.completions.create(
        messages=[{"role": "user", "content": prompt}],
        model=model,
        max_tokens=150,
    )
    return chat_completion.choices[0].message.content.strip()


def _openai_generate(prompt: str, model: str) -> str:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key or api_key.startswith("your-"):
        print("[AI WARNING] Missing OPENAI_API_KEY configuration.")
        return GENERIC_UNAVAILABLE_MSG
    import openai
    client = openai.OpenAI(api_key=api_key)
    response = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=150,
        temperature=0.7,
    )
    return response.choices[0].message.content.strip()
