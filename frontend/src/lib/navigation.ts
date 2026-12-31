import type { NavItem } from "@/types/theme";

export const NAV_ITEMS: NavItem[] = [
  { id: "chat", label: "Chat", href: "/" },
  { id: "agents", label: "Agents", href: "/agents" },
  { id: "memory", label: "Memory", href: "/memory" },
  { id: "tools", label: "Tools", href: "/tools" },
  { id: "kb", label: "Knowledge Base", href: "/knowledge-base" },
  { id: "tasks", label: "Automations", href: "/automations" },
  { id: "dashboard", label: "Dashboard", href: "/dashboard" },
  { id: "settings", label: "Settings", href: "/settings" },
  { id: "admin", label: "Admin Panel", href: "/admin", adminOnly: true },
];