import type { NavItem } from "@/types/security";

export const APP_NAME = "PROMPTSHIELD AI";
export const APP_SUBTITLE = "AI SECURITY OPERATIONS TERMINAL";
export const APP_TAGLINE = "Secure Every Prompt. Protect Every Model.";

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", href: "/dashboard", iconName: "LayoutDashboard" },
  { id: "playground", label: "AI Playground", href: "/playground", iconName: "Terminal" },
  { id: "scanner", label: "Security Scanner", href: "/scanner", iconName: "ScanSearch" },
  { id: "threat-intelligence", label: "Threat Intelligence", href: "/threat-intelligence", iconName: "Radar" },
  { id: "data-protection", label: "Data Protection", href: "/data-protection", iconName: "Lock" },
  { id: "analytics", label: "Analytics & Reports", href: "/analytics", iconName: "BarChart3" },
  { id: "red-team", label: "Red-Team Lab", href: "/red-team", iconName: "FlaskConical" },
  { id: "model-gateway", label: "Model Gateway", href: "/model-gateway", iconName: "Network" },
  { id: "settings", label: "Settings", href: "/settings", iconName: "Settings" },
];

export const ROUTE_BREADCRUMB_MAP: Record<string, string> = {
  "/": "Dashboard",
  "/dashboard": "Dashboard",
  "/playground": "AI Playground",
  "/scanner": "Security Scanner",
  "/threat-intelligence": "Threat Intelligence",
  "/threats": "Threat Intelligence",
  "/data-protection": "Data Protection",
  "/analytics": "Analytics & Reports",
  "/red-team": "Red-Team Lab",
  "/model-gateway": "Model Gateway",
  "/gateway": "Model Gateway",
  "/settings": "Settings",
};
