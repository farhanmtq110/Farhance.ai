import re
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.api.v1.endpoints.auth import get_current_user
from app.db.session import get_db
from app.models.document import Document, DocumentChunk
from app.models.user import User

router = APIRouter(prefix="/kb", tags=["kb"])

UPLOAD_ROOT = Path(__file__).resolve().parents[4] / "uploads"
ALLOWED_EXTENSIONS = {".txt", ".md", ".csv", ".log", ".pdf", ".docx"}
MAX_FILE_BYTES = 15 * 1024 * 1024


def _iter_docx_blocks(parent, parts: list[str]) -> None:
    from docx.oxml.table import CT_Tbl
    from docx.oxml.text.paragraph import CT_P
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    parent_elm = parent.element.body if hasattr(parent, "element") and hasattr(parent.element, "body") else parent

    for child in parent_elm.iterchildren():
        if isinstance(child, CT_P):
            para = Paragraph(child, parent)
            text = para.text.strip()
            if text:
                parts.append(text)
        elif isinstance(child, CT_Tbl):
            table = Table(child, parent)
            for row in table.rows:
                row_cells: list[str] = []
                for cell in row.cells:
                    cell_text = " ".join(
                        p.text.strip() for p in cell.paragraphs if p.text.strip()
                    )
                    cell_text = re.sub(r"\s+", " ", cell_text).strip()
                    if cell_text and (not row_cells or row_cells[-1] != cell_text):
                        row_cells.append(cell_text)
                if row_cells:
                    parts.append(" | ".join(row_cells))


def _extract_docx_text(path: Path) -> str:
    from docx import Document as DocxDocument

    doc = DocxDocument(str(path))
    parts: list[str] = []

    _iter_docx_blocks(doc, parts)

    for section in doc.sections:
        for header in (section.header, section.footer):
            if header is None:
                continue
            for p in header.paragraphs:
                t = p.text.strip()
                if t and t not in parts:
                    parts.append(t)
            for table in header.tables:
                for row in table.rows:
                    cells = [
                        re.sub(r"\s+", " ", c.text).strip()
                        for c in row.cells
                        if c.text.strip()
                    ]
                    cells = list(dict.fromkeys(cells))
                    if cells:
                        line = " | ".join(cells)
                        if line not in parts:
                            parts.append(line)

    return "\n".join(parts)


def _extract_pdf_text(path: Path) -> str:
    from pypdf import PdfReader

    reader = PdfReader(str(path))
    pages: list[str] = []
    for idx, page in enumerate(reader.pages, start=1):
        txt = (page.extract_text() or "").strip()
        if txt:
            pages.append(f"[Halaman {idx}]\n{txt}")
    return "\n\n".join(pages)


def _extract_text(path: Path) -> str:
    ext = path.suffix.lower()
    if ext in {".txt", ".md", ".csv", ".log"}:
        return path.read_text(encoding="utf-8", errors="ignore")
    if ext == ".pdf":
        try:
            return _extract_pdf_text(path)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Gagal baca PDF: {exc}") from exc
    if ext == ".docx":
        try:
            return _extract_docx_text(path)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Gagal baca DOCX: {exc}") from exc
    raise HTTPException(status_code=400, detail="Format file belum didukung (.txt, .md, .pdf, .docx)")


def _chunk_text(text: str, size: int = 700, overlap: int = 100) -> list[str]:
    cleaned = re.sub(r"[ \t]+", " ", text)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    if not cleaned:
        return []
    chunks: list[str] = []
    start = 0
    step = max(1, size - overlap)
    while start < len(cleaned):
        part = cleaned[start : start + size].strip()
        if part:
            chunks.append(part)
        start += step
    return chunks


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    safe_name = Path(file.filename or "dokumen.txt").name
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Format file belum didukung (.txt, .md, .pdf, .docx)")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="File kosong")
    if len(raw_bytes) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="Ukuran file melebihi batas 15 MB")

    user_dir = UPLOAD_ROOT / str(current_user.id)
    user_dir.mkdir(parents=True, exist_ok=True)
    stored_path = user_dir / f"{uuid4().hex}_{safe_name}"
    stored_path.write_bytes(raw_bytes)

    try:
        text = _extract_text(stored_path)
        chunks = _chunk_text(text)
        if not chunks:
            raise HTTPException(status_code=400, detail="Dokumen kosong atau tidak ada teks yang terbaca")

        doc = Document(
            user_id=current_user.id,
            filename=safe_name,
            storage_path=str(stored_path),
        )
        db.add(doc)
        db.flush()

        for idx, content in enumerate(chunks):
            db.add(
                DocumentChunk(
                    document_id=doc.id,
                    user_id=current_user.id,
                    chunk_index=idx,
                    content=content,
                )
            )

        db.commit()
        db.refresh(doc)
    except Exception:
        db.rollback()
        stored_path.unlink(missing_ok=True)
        raise

    return {
        "document_id": doc.id,
        "filename": doc.filename,
        "chunks_count": len(chunks),
    }