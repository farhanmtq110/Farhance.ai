import asyncio
from typing import AsyncGenerator

from google import genai
from google.genai import types

from app.core.config import settings

GEMINI_API_KEY = (settings.GEMINI_API_KEY or "").strip()
GEMINI_MODEL = (settings.GEMINI_MODEL or "gemini-2.5-flash").strip()


def _build_system_instruction(
    user_name: str,
    use_rag: bool,
    deep_mode: bool,
    rag_context: str | None = None,
) -> str:
    mode_notes: list[str] = []
    if use_rag:
        mode_notes.append(
            "Mode RAG aktif. Prioritaskan jawaban berdasarkan konteks dokumen pengguna bila relevan; "
            "jika tidak ada di dokumen, katakan secara jujur."
        )
    if deep_mode:
        mode_notes.append("Berikan penjelasan mendalam, terstruktur, dan analitis.")
    if rag_context:
        mode_notes.append(f"KONTEKS DOKUMEN:\n{rag_context}")

    extra = " ".join(mode_notes)
    return (
        f"Kamu adalah Farhance, asisten AI pribadi di workspace farhance.ai "
        f"yang membantu {user_name}. Jawab dengan ringkas, jelas, dan dalam bahasa Indonesia "
        f"kecuali pengguna meminta bahasa lain. {extra}".strip()
    )


async def stream_llm_reply(
    user_name: str,
    history: list[dict[str, str]],
    prompt: str,
    use_rag: bool = True,
    deep_mode: bool = False,
    rag_context: str | None = None,
) -> AsyncGenerator[str, None]:
    if not GEMINI_API_KEY:
        fallback = (
            f"Halo {user_name}, GEMINI_API_KEY belum disetel di backend/.env. "
            "Tambahkan API key lalu restart uvicorn agar Farhance menjawab dengan model AI asli."
        )
        for word in fallback.split(" "):
            yield word + " "
            await asyncio.sleep(0.02)
        return

    client = genai.Client(api_key=GEMINI_API_KEY)
    system_instruction = _build_system_instruction(
        user_name=user_name,
        use_rag=use_rag,
        deep_mode=deep_mode,
        rag_context=rag_context,
    )

    contents: list[types.Content] = []
    for item in history[-10:]:
        role = "user" if item["role"] == "user" else "model"
        contents.append(
            types.Content(
                role=role,
                parts=[types.Part.from_text(text=item["content"])],
            )
        )

    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=prompt)],
        )
    )

    response_stream = client.models.generate_content_stream(
        model=GEMINI_MODEL,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.7,
        ),
    )

    for chunk in response_stream:
        text = getattr(chunk, "text", None)
        if text:
            yield text
            await asyncio.sleep(0)