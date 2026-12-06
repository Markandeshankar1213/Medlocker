import os
from dotenv import load_dotenv

load_dotenv()

LLM_PROVIDER = os.getenv("LLM_PROVIDER", "gemini").lower()  # gemini, groq, openai
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

def generate_text(prompt: str, model: str = None) -> str:
    """Generate text from the configured LLM provider."""
    try:
        if LLM_PROVIDER == "groq":
            return _groq_generate(prompt, model or os.getenv("GROQ_MODEL", "llama-3.1-8b-instant"))
        elif LLM_PROVIDER == "openai":
            return _openai_generate(prompt, model or "gpt-3.5-turbo")
        else:  # default to gemini
            return _gemini_generate(prompt)
    except Exception as e:
        return f"AI service temporarily unavailable: {str(e)[:100]}"

def _gemini_generate(prompt: str) -> str:
    if not GEMINI_API_KEY or GEMINI_API_KEY.startswith("your-"):
        return "AI summary placeholder – configure GEMINI_API_KEY."
    import httpx
    response = httpx.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key={GEMINI_API_KEY}",
        json={"contents": [{"parts": [{"text": prompt}]}]},
        timeout=10.0
    )
    data = response.json()
    return data["candidates"][0]["content"]["parts"][0]["text"]

def _groq_generate(prompt: str, model: str) -> str:
    if not GROQ_API_KEY:
        return "Groq API key not set."
    from groq import Groq
    client = Groq(api_key=GROQ_API_KEY)
    chat_completion = client.chat.completions.create(
        messages=[{"role": "user", "content": prompt}],
        model=model,
        max_tokens=150,
    )
    return chat_completion.choices[0].message.content

def _openai_generate(prompt: str, model: str) -> str:
    if not OPENAI_API_KEY:
        return "OpenAI API key not set."
    import openai
    openai.api_key = OPENAI_API_KEY
    response = openai.ChatCompletion.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=150,
        temperature=0.7,
    )
    return response.choices[0].message["content"]