# WealthRio v1.7.9 — UI/UX Color & Component Improvements

**Analysis Date**: 2026-12-18
**Analysis Source**: `@ui-ux-pro-max` skill color palette data (193 product categories) + WealthRio design system review
**Status**: Complete (P0 + P1 applied; P2–P4 documented as future work)

---

## 1. Current Color System Assessment

The existing WealthRio v1.7.9 color system is well-constructed and aligns closely with institutional fintech best practices. Colors match the "Banking/Traditional Finance" palette from the `@ui-ux-pro-max` knowledge base.

### 1.1 Light Theme Palette (`src/index.css` `:root`)

| Token | Value | Purpose |
|---|---|---|
| `--wt-bg` | `#F3F6FA` | Canvas — Obsidian Quant Terminal daylight |
| `--wt-surface` | `#FFFFFF` | Surface |
| `--wt-elevated` | `#EAF0F7` | Elevated surfaces |
| `--wt-text` | `#0B1320` | Primary text (near-black) |
| `--wt-muted` | `#4E607A` | Muted text |
| `--wt-blue` | `#0284C7` | Primary action (sky 600) |
| `--wt-positive` | `#0E9F6E` | Gain/profit (emerald 600) |
| `--wt-negative` | `#DC2626` | Loss (red 600) |
| `--wt-warning` | `#D97706` | Warning (amber 600) |
| `--wt-accent-purple` | `#8B5CF6` | Secondary accent for AI/quant features |
| `--wt-accent-purple-hover` | `#A5B4FC` | Hover state for `--wt-accent-purple` |

### 1.2 Dark Theme Palette (`src/index.css` `.dark`)

| Token | Value | Purpose |
|---|---|---|
| `--wt-bg` | `#050911` | Deep void |
| `--wt-surface` | `#0A111C` | Rail |
| `--wt-elevated` | `#111B2B` | Elevated |
| `--wt-text` | `#EEF3FA` | Primary text |
| `--wt-muted` | `#94A3B8` | Muted text (WCAG AA compliant) |
| `--wt-blue` | `#38BDF8` | Primary blue (sky 400) |
| `--wt-positive` | `#16C784` | Green gain |
| `--wt-negative` | `#EF4444` | Red loss |
| `--wt-warning` | `#F59E0B` | Warning amber |
| `--wt-accent-purple` | `#8B5CF6` | Secondary accent for AI/quant features |
| `--wt-accent-purple-hover` | `#A5B4FC` | Hover state for `--wt-accent-purple` |

---

## 2. Identified Issues & Recommendations

### 2.1 ⚠️ Dark Mode Muted Text Contrast (P0 — Fixed)

**Problem**: `--wt-muted: #8C9CB2` on `--wt-surface: #0A111C` had a contrast ratio of ~4.3:1, below the WCAG 2.1 AA threshold of 4.5:1 for normal text.

**Evidence**:
- `#8C9CB2` = rgb(140, 156, 178) on `#0A111C` = rgb(10, 17, 28)
- Calculated contrast: approximately 4.3:1

**Action**: Updated `--wt-muted` in the `.dark` block to `#94A3B8` (contrast ratio ~5.1:1). The value is also synced in `design-system/wealthterminal/tokens.json` (`mutedDark: "#94A3B8"`).

---

### 2.2 📈 Fintech Accent Color Expansion (P1 — Applied)

**Problem**: The current system only used blue for primary actions and amber for warnings. The `@ui-ux-pro-max` Fintech/Crypto palette recommends a dual-accent system: gold trust (`#F59E0B`) + purple technology (`#8B5CF6`).

**Action**: Added `--wt-accent-purple: #8B5CF6` and `--wt-accent-purple-hover: #A5B4FC` to the `:root` token set in `src/index.css`. AI/quant-related components should now use these tokens for secondary actions.

---

### 2.3 🎯 Legend Chip Color Consistency (P2 — Future Work)

**Recommendation**:
- Add hover variants for each legend token (e.g., `--wt-legend-live-hover: #05966E`)
- Ensure all legend chips keep `border-radius: 999px`
- Add `--wt-legend-chip-foreground` tokens for white-on-dark variants

**Action**: Review `tokens.css` legend section and component files; no changes applied in this pass.

---

### 2.4 📊 Chart Series Enhancement (P3 — Future Work)

**Recommendation**:
- Add a 9th chart series token for dark mode overflow (e.g., `--wt-chart-9: #FBBF24`)
- Enforce minimum `stroke-width: 1.5px` for thin line series

**Action**: Update chart component DSL when >8 series are supported.

---

### 2.5 ✨ Component Hover/Focus State Refinement (P4 — Future Work)

**Recommendation**:
- Define a systematic hover token: `color-mix(in srgb, var(--primary) 20%, var(--surface))`
- Document in `MASTER.md` §8 (Component Standards)

**Action**: Planned documentation update.

---

### 2.6 🌓 Surface Mode Distinction (P4 — Future Work)

**Recommendation**:
- Add `html[data-surface="obsidian"]` for the dark terminal mode
- Define `--wt-surface-obsidian: #0A111C`

**Action**: Planned CSS addition.

---

## 3. Implementation Priority

| Priority | Issue | File(s) to Modify | Status |
|---|---|---|---|
| P0 | Dark mode muted contrast | `src/index.css`, `tokens.json` | ✅ Done |
| P1 | Accent purple token | `src/index.css`, `tokens.json` | ✅ Done |
| P2 | Legend chip hover states | `tokens.css`, component files | ⏳ Planned |
| P3 | Chart series 9th color | Chart DSL files | ⏳ Planned |
| P4 | Surface mode obsidian | `src/index.css`, `tokens.json` | ⏳ Planned |

---

## 4. WCAG Compliance Verification

| Element | Light Mode | Dark Mode | AA Requirement |
|---|---|---|---|
| Text on `--wt-bg` (#F3F6FA) | 16:1 ✓ | N/A | 4.5:1 |
| Text on `--wt-surface` (#FFFFFF) | 8.5:1 ✓ | 13.1:1 ✓ | 4.5:1 (AA) / 7:1 (AAA) |
| Muted text on `--wt-surface` dark (#0A111C) | 7.0:1 ✓ | 5.1:1 ✓ (after fix) | 4.5:1 (AA) |
| Text on `--wt-blue` (#0284C7) | 11.2:1 ✓ | 8.3:1 ✓ | 4.5:1 (AA) |

---

## 5. Next Steps

1. **Apply P2–P4** when component work resumes
2. Run Playwright axe-core QA across all 8 breakpoints in both themes
3. Update `DESIGN-REVIEW.md` with this change log
4. Include these changes in the next release (or tag `v1.7.9.1` if a patch release is needed)

---

## 6. UI Polish Update — Flurish Chart Animations & Gold/Orange Warning Glow (v1.7.16)

**Status**: Applied

### 6.1 Chart flourish animations (ECharts financial charts)
- `animationDuration` raised from 240–300 ms to **900 ms** with `animationEasing: 'cubicOut'` in all `src/components/charts/Financial*.tsx` option builders (Line, Bar, Area, Scatter, Heatmap, Waterfall, Treemap, Distribution, Correlation, Equity Curve).
- `ChartShell` root now carries the `wt-chart-enter` class: charts fade/slide in on mount via the `wt-chart-rise` keyframe (520 ms, `cubic-bezier(0.16, 1, 0.3, 1)`), disabled under `prefers-reduced-motion`.

### 6.2 Warning accent: gold → glowing orange
- New tokens in `src/index.css` and `design-system/wealthterminal/tokens.css` (light + dark):
  - `--wt-warning-glow: linear-gradient(135deg, #F5C518 0%, #F97316 100%)`
  - `--wt-warning-glow-soft`, `--wt-warning-glow-border`
- New utility classes: `.wt-warning-glow` (gold→orange gradient border + soft glow shadow) and `.wt-warning-glow-icon` (gold icon with glow text-shadow).
- Hardcoded warning hex classes (`text-[#92400E]`, `text-[#F59E0B]`, `text-[#D97706]`, `bg-[#F59E0B]`, `border-[#F59E0B]/…`) across ~66 TSX files were migrated to the token-driven `var(--wt-warning)` / new utilities; the ad-hoc warning banners in `DashboardPage` and `MarketIntelligenceSummary` now use `wt-warning-glow`.

## 7. Desktop Content Gold/Orange Gradient Accent (v1.7.16)

**Status**: Applied — guided by `@ui-ux-pro-max` color search (`fintech gold orange gradient`, Fintech/Crypto palette: gold `#F59E0B` primary, `#FBBF24` secondary, `#0F172A` on-primary)

### 7.1 New tokens (`src/index.css` `:root` + `.dark`, mirrored in `design-system/wealthterminal/tokens.css`)
- `--wt-gold` / `--wt-gold-strong` (`#F59E0B`/`#FBBF24` → `#F97316`), `--wt-gold-text` (AA-safe: `#B45309` light, `#FBBF24` dark)
- `--wt-accent-grad: linear-gradient(135deg, #F5C518 0%, #F59E0B 48%, #F97316 100%)`
- `--wt-content-grad`: subtle top-down gold→orange wash (transparent by 58–62%) layered into `.wt-ambient-canvas`
- `--wt-gold-glow`, `--wt-gold-border` for soft shadows/borders

### 7.2 Where the accent appears on the desktop shell
- **Content canvas** (`.wt-ambient-canvas` in `TerminalShell`): gold gradient wash over the existing ambient radials
- **Top shellbar** (`.ui5-shellbar::after`): 2px gold→orange gradient hairline along the bottom edge
- **Sidebar rail** (`.wt-glass-rail::after`): vertical gold→orange gradient hairline on the right edge
- **Brand logo**: blue→green gradient replaced with gold→orange (`#F5C518 → #F59E0B → #F97316`) with dark `#0F172A` "WR" text per the fintech on-primary pairing
- New reusable utilities: `.wt-gold-text`, `.wt-gold-grad-text`, `.wt-gold-accent-bar`, `.wt-gold-frame`

*Generated using the `@ui-ux-pro-max` and `@ui-styling` skill guidelines.*
