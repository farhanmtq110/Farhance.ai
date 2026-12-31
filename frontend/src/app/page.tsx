"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  FileText,
  Loader2,
  Paperclip,
  Send,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ApprovalCard } from "@/components/ApprovalCard";
import {
  fetchConversations,
  fetchMessages,
  resolveApprovalApi,
  uploadKbDocument,
  type UploadedKbDocument,
} from "@/lib/chatApi";
import { apiFetch, getSessionUser, hasSeenWelcome } from "@/lib/session";
import type { ChatMessage, ConversationSummary } from "@/types/chat";

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[#4f6ef7]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export default function ChatPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [userName, setUserName] = useState("Farhan");
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [useRag, setUseRag] = useState(true);
  const [deepMode, setDeepMode] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<UploadedKbDocument | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const user = getSessionUser();
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!hasSeenWelcome()) {
      router.replace("/welcome");
      return;
    }
    setUserName(user.name);
    setReady(true);

    fetchConversations().then((list) => setConversations(list));
  }, [router]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isStreaming]);

  const handleSelectConversation = async (convId: string) => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveConvId(convId);
    const history = await fetchMessages(convId);
    setMessages(history);
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveConvId("");
    setMessages([]);
    setAttachedDoc(null);
    setUploadError(null);
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingDoc(true);
    setUploadError(null);
    try {
      const doc = await uploadKbDocument(file);
      setAttachedDoc(doc);
      setUseRag(true);
    } catch (err) {
      setUploadError((err as Error).message || "Gagal upload dokumen");
    } finally {
      setUploadingDoc(false);
      e.target.value = "";
    }
  };

  const streamChatFromApi = async (
    promptText: string,
    docForTurn: UploadedKbDocument | null
  ) => {
    const assistantId = `msg-${Date.now()}-ai`;
    setIsStreaming(true);
    setMessages((prev) => [
      ...prev,
      { id: assistantId, role: "assistant", content: "", createdAt: "Streaming" },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await apiFetch("/chat/stream", {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({
          conversation_id: activeConvId ? Number(activeConvId) : null,
          prompt: promptText,
          use_rag: useRag || Boolean(docForTurn),
          deep_mode: deepMode,
          attachment_name: docForTurn?.filename ?? null,
          document_id: docForTurn?.document_id ?? null,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const rawEvent of events) {
          const lines = rawEvent.split("\n");
          const eventLine = lines.find((l) => l.startsWith("event:"));
          const dataLine = lines.find((l) => l.startsWith("data:"));
          if (!eventLine || !dataLine) continue;

          const eventName = eventLine.replace("event:", "").trim();
          const data = JSON.parse(dataLine.replace("data:", "").trim());

          if (eventName === "meta") {
            const newId = String(data.conversation_id);
            setActiveConvId(newId);
            setConversations((prev) => {
              const exists = prev.some((c) => c.id === newId);
              if (exists) return prev;
              return [
                {
                  id: newId,
                  title: data.title,
                  agentName: "Farhance",
                  updatedAt: "Baru saja",
                },
                ...prev,
              ];
            });
          } else if (eventName === "token") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: m.content + data.delta } : m
              )
            );
          } else if (eventName === "approval") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, approval: data } : m
              )
            );
          } else if (eventName === "done") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, createdAt: "Selesai" } : m
              )
            );
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: "Gagal terhubung ke backend SSE /chat/stream.",
                  createdAt: "Error",
                }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isStreaming || uploadingDoc) return;

    const docForTurn = attachedDoc;
    const trimmed =
      input.trim() ||
      (docForTurn ? `Analisis isi dokumen ${docForTurn.filename}` : "");
    if (!trimmed) return;

    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}-u`,
        role: "user",
        content: input.trim() || `Melampirkan ${docForTurn?.filename}`,
        attachmentName: docForTurn?.filename ?? null,
        createdAt: "Baru saja",
      },
    ]);
    setInput("");
    setAttachedDoc(null);
    setUploadError(null);

    await streamChatFromApi(trimmed, docForTurn);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleResolveApproval = async (
    approvalId: string,
    decision: "approved" | "rejected"
  ) => {
    try {
      await resolveApprovalApi(approvalId, decision);
      setMessages((prev) =>
        prev.map((m) =>
          m.approval?.id === approvalId
            ? { ...m, approval: { ...m.approval, status: decision } }
            : m
        )
      );
    } catch {
      // biarkan status pending jika API gagal
    }
  };

  if (!ready) {
    return <div className="min-h-dvh bg-white" />;
  }

  const isEmpty = messages.length === 0;

  const renderToolbar = () => (
    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/80 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50">
        {uploadingDoc ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4f6ef7]" />
        ) : (
          <Paperclip className="h-3.5 w-3.5" />
        )}
        <span>{uploadingDoc ? "Uploading..." : "Attach"}</span>
        <input
          type="file"
          accept=".pdf,.docx,.txt,.md,.csv,.log"
          className="hidden"
          onChange={handleAttachFile}
          disabled={uploadingDoc}
        />
      </label>

      <button
        type="button"
        onClick={() => setUseRag((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition ${
          useRag
            ? "border-indigo-200 bg-indigo-50 text-[#4f6ef7]"
            : "border-slate-200/80 text-slate-600 hover:bg-slate-50"
        }`}
      >
        <Database className="h-3.5 w-3.5" />
        <span>RAG</span>
      </button>

      <button
        type="button"
        onClick={() => setDeepMode((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition ${
          deepMode
            ? "border-indigo-200 bg-indigo-50 text-[#4f6ef7]"
            : "border-slate-200/80 text-slate-600 hover:bg-slate-50"
        }`}
      >
        <FileText className="h-3.5 w-3.5" />
        <span>Deep Research</span>
      </button>
    </div>
  );

  const renderAttachmentBanner = () => {
    if (!attachedDoc && !uploadError) return null;
    return (
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        {attachedDoc && (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 py-1 text-[#4f6ef7]">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="max-w-[240px] truncate font-medium">
              {attachedDoc.filename}
            </span>
            <span className="text-[11px] opacity-80">
              ({attachedDoc.chunks_count} chunk)
            </span>
            <button
              type="button"
              onClick={() => setAttachedDoc(null)}
              aria-label="Hapus file terlampir"
              className="ml-0.5 rounded p-0.5 hover:bg-indigo-100"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        {uploadError && <span className="text-rose-600">{uploadError}</span>}
      </div>
    );
  };

  return (
    <AppShell
      userName={userName}
      conversations={conversations}
      activeConversationId={activeConvId}
      onSelectConversation={handleSelectConversation}
      onNewChat={handleNewChat}
      agentStatus={isStreaming ? "streaming" : "standby"}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {isEmpty ? (
          <div className="flex flex-1 flex-col items-center justify-center px-4 pb-8">
            <div className="w-full max-w-2xl space-y-7 text-center">
              <div className="space-y-4">
                <div className="orb-gradient mx-auto h-16 w-16 rounded-full" />
                <div className="space-y-1">
                  <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-[34px]">
                    Good Morning, {userName}
                  </h1>
                  <p className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[30px]">
                    How Can I <span className="text-[#4f6ef7]">Assist You Today?</span>
                  </p>
                </div>
              </div>

              <form onSubmit={handleSend} className="space-y-3 text-left">
                <div className="rounded-3xl border border-indigo-100/90 bg-white p-4 shadow-[0_14px_40px_rgba(79,110,247,0.08)]">
                  {renderAttachmentBanner()}
                  <div className="flex items-start gap-2.5">
                    <Sparkles className="mt-1 h-4 w-4 shrink-0 text-[#4f6ef7]" />
                    <textarea
                      rows={3}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSend();
                        }
                      }}
                      placeholder="Initiate a query or send a command to Farhance..."
                      className="w-full resize-none bg-transparent text-sm text-slate-800 placeholder:text-slate-400 outline-none"
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {renderToolbar()}

                    <button
                      type="submit"
                      disabled={uploadingDoc}
                      className="brand-gradient flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
                      aria-label="Kirim pesan"
                    >
                      {uploadingDoc ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="sidebar-scroll flex-1 overflow-y-auto px-4 py-6">
              <div className="mx-auto max-w-3xl space-y-5">
                {messages.map((msg) => {
                  const isPendingAssistant =
                    msg.role === "assistant" && !msg.content && isStreaming;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          msg.role === "user"
                            ? "bg-[#4f6ef7] text-white"
                            : "border border-slate-200/80 bg-slate-50/80 text-slate-800"
                        }`}
                      >
                        {msg.role === "user" && msg.attachmentName && (
                          <div className="mb-1.5 inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] text-indigo-50">
                            <FileText className="h-3 w-3" />
                            <span className="max-w-[200px] truncate">
                              {msg.attachmentName}
                            </span>
                          </div>
                        )}

                        {isPendingAssistant ? (
                          <div className="flex items-center gap-2 text-slate-500">
                            <Loader2 className="h-4 w-4 animate-spin text-[#4f6ef7]" />
                            <span className="text-xs">Farhance sedang memproses...</span>
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap">
                            {renderInlineBold(msg.content)}
                          </p>
                        )}

                        {msg.approval && (
                          <div className="mt-3">
                            <ApprovalCard
                              approval={msg.approval}
                              onResolve={handleResolveApproval}
                            />
                          </div>
                        )}
                        <p
                          className={`mt-2 text-[10px] ${
                            msg.role === "user" ? "text-indigo-100" : "text-slate-400"
                          }`}
                        >
                          {msg.createdAt}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white/90 px-4 py-3 backdrop-blur-md">
              <form onSubmit={handleSend} className="mx-auto max-w-3xl">
                <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
                  {renderAttachmentBanner()}
                  <div className="flex items-end gap-2">
                    <textarea
                      rows={1}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSend();
                        }
                      }}
                      placeholder="Tanya Farhance apa saja..."
                      className="max-h-32 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-800 outline-none"
                    />
                    {isStreaming ? (
                      <button
                        type="button"
                        onClick={handleStop}
                        aria-label="Hentikan respons"
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white"
                      >
                        <Square className="h-4 w-4 animate-pulse" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={uploadingDoc}
                        aria-label="Kirim pesan"
                        className="brand-gradient flex h-10 w-10 items-center justify-center rounded-xl text-white disabled:opacity-60"
                      >
                        {uploadingDoc ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between px-1">
                    {renderToolbar()}
                  </div>
                </div>
              </form>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}