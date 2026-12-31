import re
from sqlalchemy.orm import Session

from app.models.document import DocumentChunk


def _tokens(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-zA-Z0-9_]{2,}", text.lower())}


def retrieve_rag_context(
    db: Session,
    user_id: int,
    query: str,
    document_id: int | None = None,
    top_k: int = 4,
) -> str | None:
    q = db.query(DocumentChunk).filter(DocumentChunk.user_id == user_id)
    if document_id is not None:
        q = q.filter(DocumentChunk.document_id == document_id)

    rows = q.order_by(DocumentChunk.id.desc()).limit(200).all()
    if not rows:
        return None

    query_tokens = _tokens(query)
    scored: list[tuple[int, DocumentChunk]] = []
    for row in rows:
        row_tokens = _tokens(row.content)
        score = len(query_tokens & row_tokens)
        scored.append((score, row))

    scored.sort(key=lambda item: (item[0], item[1].id), reverse=True)
    selected = [row for score, row in scored[:top_k] if score > 0]
    if not selected:
        selected = [row for _, row in scored[: min(2, len(scored))]]

    return "\n\n---\n\n".join(
        f"[Doc #{r.document_id} | Chunk {r.chunk_index}]\n{r.content}" for r in selected
    )