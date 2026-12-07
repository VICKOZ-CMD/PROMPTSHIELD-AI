# UI Design System — PROMPTSHIELD AI

## Color Palette

- **Main Background:** `#050505`
- **Panel Background:** `#0B0D10`
- **Electric Cyan:** `#00F0FF`
- **Neon Green:** `#00FF66`
- **Crimson Red:** `#FF003C`
- **Text Primary:** `#F5F7FA`
- **Text Secondary:** `#8B949E`

## Typography

- **Display / Headings:** `Orbitron` (`--font-orbitron`)
- **Technical / Telemetry:** `JetBrains Mono` (`--font-jetbrains-mono`)
- **Body:** `Inter` (`--font-inter`)

## Core Components (`src/components/shared/`)

- `PanelCard` — Obsidian container with optional `.chamfer-panel` clip-path and thin cyan border.
- `PageHeader` — Consistent page title, subtitle, and `DEMO MODE` indicator.
- `StatusIndicator` — Colored dot + monospace status label.
- `RiskBadge` & `ActionBadge` — Severity (`LOW`/`MEDIUM`/`HIGH`/`CRITICAL`) and policy (`ALLOW`/`BLOCK`/`REVIEW`) badges.
- `DataTable` — Typed table with empty state and row click support.
- `Modal` — Accessible dialog with Escape key handling and Framer Motion transitions.
- `StateViews` — `LoadingState`, `EmptyState`, and `ErrorState`.
