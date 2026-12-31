import { apiFetch } from "./session";
import type { ChatMessage, ConversationSummary } from "@/types/chat";

export type UploadedKbDocument = {
  document_id: number;
  filename: string;
  chunks_count: number;
};

export type StreamChatPayload = {
  conversation_id: number | null;
  prompt: string;
  use_rag: boolean;
  deep_mode: boolean;
  attachment_name?: string | null;
  document_id?: number | null;
};

export type StreamChatCallbacks = {
  onMeta?: (meta: { conversation_id: number; title?: string }) => void;
  onToken?: (delta: string) => void;
  onApproval?: (approval: Record<string, unknown>) => void;
  onDone?: (done: { message_id: string }) => void;
};

export async function fetchConversations(): Promise<ConversationSummary[]> {
  const res = await apiFetch("/chat/conversations", { method: "GET" });
  if (!res.ok) return [];
  return (await res.json()) as ConversationSummary[];
}

export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const res = await apiFetch(`/chat/conversations/${conversationId}/messages`, {
    method: "GET",
  });
  if (!res.ok) return [];
  return (await res.json()) as ChatMessage[];
}

export async function resolveApprovalApi(
  approvalId: string,
  decision: "approved" | "rejected"
): Promise<void> {
  const res = await apiFetch(`/chat/approvals/${approvalId}/resolve`, {
    method: "POST",
    body: JSON.stringify({ decision }),
  });
  if (!res.ok) {
    throw new Error("Gagal menyimpan keputusan approval");
  }
}

export async function uploadKbDocument(file: File): Promise<UploadedKbDocument> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await apiFetch("/kb/upload", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    let message = "Gagal mengunggah dokumen";
    try {
      const err = (await res.json()) as { detail?: string };
      if (err.detail) message = err.detail;
    } catch {
      // Abaikan jika body error bukan JSON
    }
    throw new Error(message);
  }

  return (await res.json()) as UploadedKbDocument;
}

export async function streamChatApi(
  payload: StreamChatPayload,
  callbacks: StreamChatCallbacks
): Promise<void> {
  const res = await apiFetch("/chat/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok || !res.body) {
    throw new Error("Gagal memulai stream chat");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      const eventLine = block.split("\n").find((l) => l.startsWith("event: "));
      const dataLine = block.split("\n").find((l) => l.startsWith("data: "));
      if (!dataLine) continue;

      const eventName = eventLine?.slice(7).trim();
      const data = JSON.parse(dataLine.slice(6));

      if (eventName === "meta") callbacks.onMeta?.(data);
      if (eventName === "token" && data.delta) callbacks.onToken?.(data.delta);
      if (eventName === "approval") callbacks.onApproval?.(data);
      if (eventName === "done") callbacks.onDone?.(data);
    }
  }
}