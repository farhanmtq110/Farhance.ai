export type MessageRole = "user" | "assistant" | "system";

export interface ApprovalRequest {
  id: string;
  toolName: string;
  reason: string;
  payloadPreview: string;
  status: "pending" | "approved" | "rejected";
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  attachmentName?: string | null;
  approval?: ApprovalRequest;
}

export interface ConversationSummary {
  id: string;
  title: string;
  agentName: string;
  updatedAt: string;
}