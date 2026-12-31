export type ThemeMode = "dark" | "light";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  adminOnly?: boolean;
}