import json
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.endpoints.auth import get_current_user
from app.db.session import get_db
from app.models.chat import ApprovalRequest, Conversation, Message
from app.models.user import User
from app.services.llm import stream_llm_reply
from app.services.rag import retrieve_rag_context

router = APIRouter(prefix="/chat", tags=["chat"])

RISKY_KEYWORDS = (
    "hapus",
    "delete",
    "write file",
    "tulis file",
    "kirim email",
    "shell",
    "terminal",
)


class ChatStreamRequest(BaseModel):
    conversation_id: int | None = None
    prompt: str
    use_rag: bool = True
    deep_mode: bool = False
    attachment_name: str | None = None
    document_id: int | None = None


class ApprovalDecisionRequest(BaseModel):
    decision: str


@router.get("/conversations")
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Conversation)
        .where(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
    ).all()
    return [
        {
            "id": str(c.id),
            "title": c.title,
            "agentName": c.agent_name,
            "updatedAt": c.updated_at.isoformat(),
        }
        for c in rows
    ]


@router.get("/conversations/{conversation_id}/messages")
def get_messages(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = db.scalar(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Percakapan tidak ditemukan")

    msgs = db.scalars(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.id.asc())
    ).all()

    return [
        {
            "id": str(m.id),
            "role": m.role,
            "content": m.content,
            "createdAt": m.created_at.strftime("%H:%M"),
            "approval": (
                {
                    "id": str(m.approval.id),
                    "toolName": m.approval.tool_name,
                    "reason": m.approval.reason,
                    "payloadPreview": m.approval.payload_preview,
                    "status": m.approval.status,
                }
                if m.approval
                else None
            ),
        }
        for m in msgs
    ]


@router.post("/stream")
async def stream_chat(
    body: ChatStreamRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prompt = body.prompt.strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt tidak boleh kosong")

    conv = None
    if body.conversation_id is not None:
        conv = db.scalar(
            select(Conversation).where(
                Conversation.id == body.conversation_id,
                Conversation.user_id == current_user.id,
            )
        )
    if not conv:
        conv = Conversation(
            user_id=current_user.id,
            title=prompt[:60],
            agent_name="Farhance",
        )
        db.add(conv)
        db.commit()
        db.refresh(conv)

    existing_msgs = db.scalars(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.id.asc())
    ).all()
    history_payload = [{"role": m.role, "content": m.content} for m in existing_msgs]

    db.add(Message(conversation_id=conv.id, role="user", content=prompt))
    db.commit()

    rag_context = (
        retrieve_rag_context(
            db=db,
            user_id=current_user.id,
            query=prompt,
            document_id=body.document_id,
        )
        if body.use_rag
        else None
    )

    user_id = current_user.id
    user_name = current_user.name

    async def event_generator():
        yield f"event: meta\ndata: {json.dumps({'conversation_id': conv.id, 'title': conv.title})}\n\n"

        full_reply_parts: list[str] = []
        try:
            async for delta in stream_llm_reply(
                user_name=user_name,
                history=history_payload,
                prompt=prompt,
                use_rag=body.use_rag,
                deep_mode=body.deep_mode,
                rag_context=rag_context,
            ):
                full_reply_parts.append(delta)
                yield f"event: token\ndata: {json.dumps({'delta': delta})}\n\n"
        except Exception as exc:
            err_text = f"\n\n[Error LLM: {exc}]"
            full_reply_parts.append(err_text)
            yield f"event: token\ndata: {json.dumps({'delta': err_text})}\n\n"

        full_reply = "".join(full_reply_parts).strip()

        assistant_msg = Message(
            conversation_id=conv.id,
            role="assistant",
            content=full_reply,
        )
        db.add(assistant_msg)
        db.commit()
        db.refresh(assistant_msg)

        if any(keyword in prompt.lower() for keyword in RISKY_KEYWORDS):
            approval = ApprovalRequest(
                message_id=assistant_msg.id,
                tool_name="shell_or_file_write",
                reason="Gate persetujuan sebelum menulis file atau menjalankan perintah eksternal.",
                payload_preview=json.dumps(
                    {
                        "rag": body.use_rag,
                        "deepMode": body.deep_mode,
                        "attachment": body.attachment_name,
                        "documentId": body.document_id,
                        "userId": user_id,
                    },
                    indent=2,
                ),
                status="pending",
            )
            db.add(approval)
            db.commit()
            db.refresh(approval)

            yield (
                f"event: approval\ndata: "
                f"{json.dumps({'id': str(approval.id), 'toolName': approval.tool_name, 'reason': approval.reason, 'payloadPreview': approval.payload_preview, 'status': approval.status})}\n\n"
            )

        yield f"event: done\ndata: {json.dumps({'message_id': str(assistant_msg.id)})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/approvals/{approval_id}/resolve")
def resolve_approval(
    approval_id: int,
    body: ApprovalDecisionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if body.decision not in {"approved", "rejected"}:
        raise HTTPException(status_code=400, detail="Keputusan harus approved atau rejected")

    approval = db.scalar(select(ApprovalRequest).where(ApprovalRequest.id == approval_id))
    if not approval:
        raise HTTPException(status_code=404, detail="Approval tidak ditemukan")

    msg = db.scalar(select(Message).where(Message.id == approval.message_id))
    conv = (
        db.scalar(
            select(Conversation).where(
                Conversation.id == msg.conversation_id,
                Conversation.user_id == current_user.id,
            )
        )
        if msg
        else None
    )
    if not conv:
        raise HTTPException(status_code=403, detail="Akses ditolak")

    approval.status = body.decision
    db.commit()
    return {"id": str(approval.id), "status": approval.status}