"use client";

import { AlertTriangle, Check, X } from "lucide-react";
import type { ApprovalRequest } from "@/types/chat";

interface ApprovalCardProps {
  approval: ApprovalRequest;
  onResolve: (id: string, decision: "approved" | "rejected") => void;
}

export function ApprovalCard({ approval, onResolve }: ApprovalCardProps) {
  const isPending = approval.status === "pending";

  return (
    <div className="approval-accent mt-3 rounded-2xl border p-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-warning)]" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--accent-warm-soft)]">
              Persetujuan Tool Berisiko: {approval.toolName}
            </p>
            <span className="rounded-full bg-[var(--accent-warning)]/20 px-2 py-0.5 text-[10px] uppercase text-[var(--accent-warm-soft)]">
              {approval.status}
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">{approval.reason}</p>
          <pre className="overflow-x-auto rounded-xl bg-[var(--bg-canvas)]/80 p-2.5 text-[11px] text-[var(--text-primary)]">
            {approval.payloadPreview}
          </pre>

          {isPending && (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onResolve(approval.id, "approved")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[#0B132B] transition hover:opacity-90"
              >
                <Check className="h-3.5 w-3.5" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => onResolve(approval.id, "rejected")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]/40"
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}