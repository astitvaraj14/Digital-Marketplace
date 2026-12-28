"""Google AI Studio connection and Gemini API key verification script."""

import os
from dotenv import load_dotenv
from google import genai

load_dotenv()


def verify_gemini_connection() -> str:
    """Verify Gemini API connectivity using environment credentials."""
    api_key = os.getenv("GEMINI_API_KEY")
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    if not api_key:
        raise ValueError("GEMINI_API_KEY is not set in environment variables.")

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=model_name,
        contents="Hello Gemini! Confirm system operational status.",
    )

    print("--- Gemini Connection Test Success ---")
    print(f"Model: {model_name}")
    print(f"Response: {response.text}")
    return response.text


if __name__ == "__main__":
    verify_gemini_connection()

