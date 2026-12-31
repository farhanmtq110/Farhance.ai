"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  Brain,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { NAV_ITEMS } from "@/lib/navigation";
import { clearSessionUser } from "@/lib/session";
import type { ConversationSummary } from "@/types/chat";

const ICON_MAP: Record<string, React.ReactNode> = {
  chat: <MessageSquare className="h-4 w-4" />,
  agents: <Bot className="h-4 w-4" />,
  memory: <Brain className="h-4 w-4" />,
  tools: <Wrench className="h-4 w-4" />,
  kb: <Database className="h-4 w-4" />,
  tasks: <Clock className="h-4 w-4" />,
  dashboard: <LayoutDashboard className="h-4 w-4" />,
  settings: <Settings className="h-4 w-4" />,
  admin: <Shield className="h-4 w-4" />,
};

interface AppShellProps {
  children: React.ReactNode;
  userName?: string;
  conversations?: ConversationSummary[];
  activeConversationId?: string;
  onSelectConversation?: (id: string) => void;
  onNewChat?: () => void;
  agentStatus?: "standby" | "streaming" | "offline";
}

export function AppShell({
  children,
  userName = "Farhan",
  conversations = [],
  activeConversationId,
  onSelectConversation,
  onNewChat,
  agentStatus = "standby",
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showMoreNav, setShowMoreNav] = useState(false);

  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(query.trim().toLowerCase())
  );

  const primaryNav = NAV_ITEMS.slice(0, 4);
  const secondaryNav = NAV_ITEMS.slice(4);

  const handleLogout = () => {
    clearSessionUser();
    router.push("/login");
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3.5 py-4">
      <div className="sidebar-scroll space-y-4 overflow-y-auto pr-0.5">
        <div className="flex items-center justify-between px-1">
          <Link href="/" className="flex items-center gap-2">
            <div className="brand-gradient flex h-7 w-7 items-center justify-center rounded-lg text-white">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-[#4f6ef7]">
              farhance.ai
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full rounded-xl border border-slate-200/90 bg-white py-2 pl-8 pr-10 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#4f6ef7]"
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-400">
            ⌘K
          </span>
        </div>

        <nav className="space-y-0.5">
          {primaryNav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition ${
                  active
                    ? "bg-indigo-50/80 font-medium text-[#4f6ef7]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {ICON_MAP[item.id]}
                <span>{item.label}</span>
              </Link>
            );
          })}

          {showMoreNav &&
            secondaryNav.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition ${
                    active
                      ? "bg-indigo-50/80 font-medium text-[#4f6ef7]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {ICON_MAP[item.id]}
                  <span>{item.label}</span>
                </Link>
              );
            })}

          {secondaryNav.length > 0 && (
            <button
              type="button"
              onClick={() => setShowMoreNav((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] text-slate-400 hover:text-slate-600"
            >
              <span>{showMoreNav ? "Sembunyikan menu" : "Menu lainnya"}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showMoreNav ? "rotate-180" : ""}`}
              />
            </button>
          )}
        </nav>

        {filteredConversations.length > 0 && (
          <div className="space-y-2 pt-2">
            <p className="px-2.5 text-[11px] font-medium text-slate-400">Riwayat</p>
            <div className="space-y-1">
              {filteredConversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    onSelectConversation?.(conv.id);
                    setMobileOpen(false);
                  }}
                  className={`w-full rounded-xl px-2.5 py-2 text-left text-xs transition ${
                    conv.id === activeConversationId
                      ? "bg-slate-100/90 text-slate-900"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                >
                  <p className="truncate">{conv.title}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-1.5 border-t border-slate-100 pt-3 pb-10">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
        >
          <span className="flex items-center gap-2">
            <LogOut className="h-3.5 w-3.5" />
            <span>{userName}</span>
          </span>
          <span className="text-[11px] text-[#4f6ef7]">Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-white text-slate-900">
      <aside className="hidden w-[240px] shrink-0 border-r border-slate-200/70 bg-white lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[250px] bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="flex h-14 items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#4f6ef7]" />
              <span>Farhance Hermes</span>
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  agentStatus === "streaming"
                    ? "animate-pulse text-[#4f6ef7]"
                    : "text-emerald-500"
                }`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onNewChat?.();
                setMobileOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Chat</span>
            </button>
            <Link
              href="/welcome"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-indigo-50 text-xs font-semibold text-[#4f6ef7]"
              title="Kembali ke layar Welcome"
            >
              {userName.slice(0, 1).toUpperCase()}
            </Link>
          </div>
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </div>
  );
}