# farhance.ai

Personal AI workspace berbasis **Next.js** (frontend) dan **FastAPI** (backend) dengan fitur chat streaming (SSE), **Knowledge Base (RAG)** untuk dokumen (`PDF`, `DOCX`, `TXT`, `MD`, `CSV`, `LOG`), dan mode **Deep Research**.

## Fitur Utama
- **Streaming Chat (SSE)** melalui endpoint `POST /api/v1/chat/stream`
- **Knowledge Base / RAG** (`POST /api/v1/kb/upload`) dengan ekstraksi teks paragraf, tabel, dan header/footer `.docx` serta halaman `.pdf`
- **Deep Research Toggle** & **RAG Toggle** yang persisten di UI composer
- **Auto-clear attachment** saat pesan terkirim tanpa perlu menghapus manual
- **Autentikasi pengguna** berbasis JWT

## Tech Stack
- **Frontend:** Next.js, TypeScript, Tailwind CSS, Lucide React
- **Backend:** FastAPI, SQLModel/SQLAlchemy, `pypdf`, `python-docx`, Google GenAI SDK (`google-genai`)
- **Database:** PostgreSQL / SQLite (konfigurasi via `DATABASE_URL`)
- **Container:** Docker Compose (`docker-compose.yml`)

## Struktur Proyek
```text
farhance.ai/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # auth.py, chat.py, kb.py
│   │   ├── core/               # config.py, security.py
│   │   ├── db/                 # base.py, session.py
│   │   ├── models/             # chat.py, document.py, user.py
│   │   └── services/           # llm.py, rag.py
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/                # login, welcome, page.tsx
│   │   ├── components/         # AppShell, ApprovalCard, ThemeProvider
│   │   ├── lib/                # chatApi.ts, session.ts, navigation.ts
│   │   └── types/              # chat.ts, theme.ts
│   ├── .env.example
│   └── package.json
└── docker-compose.yml
```

## Menjalankan Secara Lokal

### 1. Backend (FastAPI)
```powershell
cd backend
Copy-Item .env.example .env
# Isi GEMINI_API_KEY, JWT_SECRET_KEY, dan DATABASE_URL di backend/.env

python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```
Backend berjalan di `http://localhost:8000` (dokumentasi API: `http://localhost:8000/docs`).

### 2. Frontend (Next.js)
```powershell
cd frontend
Copy-Item .env.example .env.local
# Pastikan NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1

npm install
npm run dev
```
Frontend berjalan di `http://localhost:3000`.

## Keamanan & Environment
- Jangan pernah meng-commit `.env`, `frontend/.env.local`, folder `backend/uploads/`, maupun file database lokal (`*.db`).
- Gunakan `.env.example` sebagai template konfigurasi.