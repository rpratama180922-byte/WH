import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Briefcase,
  Globe,
  ShieldAlert,
  BookOpenCheck,
  Library,
  Database,
  Settings,
  Search,
  Sun,
  Moon,
  User,
  UserPlus,
  Check,
  ChevronDown,
  Pencil,
  Trash2,
  Copy,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Info,
  RefreshCw,
  Bell,
  Command,
  Sliders,
  ShieldCheck,
  Network,
  Download,
  Lock,
  CloudUpload,
  Microscope,
  Sigma,
  Radar,
  Bot,
  Layers,
  Sparkles,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { useSecurity } from '../../context/SecurityContext.tsx';
import { formatCompactIDR, formatIDR, formatPct } from '../../lib/finance.ts';
import {
  computeMarketStripSnapshot,
  formatCompactVolume,
  useDebouncedValue,
} from '../../lib/responsiveTerminal.ts';
import type { UiDensity } from '../../lib/uiPreferences.ts';
import { CommandPaletteModal } from './CommandPaletteModal.tsx';
import { NotificationDrawer } from './NotificationDrawer.tsx';
import { SystemHealthControl } from './SystemHealthControl.tsx';
import { CloudSyncControl } from './CloudSyncControl.tsx';
import { EngineStatusIndicator } from './EngineStatusIndicator.tsx';
import { useEngineStatus } from '../../hooks/useEngineStatus.ts';
import { useDesktopUpdater } from '../../hooks/useDesktopUpdater.tsx';
import { DesktopBridge } from '../desktop/DesktopBridge.tsx';
import { SaveBackupModal } from '../settings/SaveBackupModal.tsx';
import { ModuleBriefAndInsightBar } from './ModuleBriefAndInsightBar.tsx';
import { prefetchRouteChunk } from '../../lib/routePrefetch.ts';
import {
  MOTION_EASE,
  MOTION_SPRINGS,
  NumericFlash,
  TerminalScrollProgress,
} from '../ui/MotionPrimitives.tsx';
import { TransactionModal } from '../portfolio/TransactionModal.tsx';
import { GoogleSheetsAutoSyncRunner } from '../portfolio/GoogleSheetsAutoSyncRunner.tsx';
import { QUICK_TRADE_EVENT, type QuickTradePayload } from '../../lib/quickTrade.ts';
import {
  resolveUnifiedModuleFromPath,
  UNIFIED_MODULES,
  UNIFIED_MODULE_NAV_ITEMS,
  type UnifiedModuleId,
} from '../../lib/core/platformArchitecture.ts';

interface NavGroup {
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    moduleId?: UnifiedModuleId;
    tier?: 'ESSENTIAL' | 'PRO';
    matchPrefixes?: string[];
  }>;
}

const MODULE_NAV_ICONS: Record<UnifiedModuleId, React.ComponentType<{ className?: string }>> = {
  MOD_01_MARKET_OPPORTUNITY: Globe,
  MOD_02_EQUITY_RESEARCH: Microscope,
  MOD_03_QUANT_STRATEGY: Sigma,
  MOD_04_SMART_MONEY: Radar,
  MOD_05_PORTFOLIO_RISK: Briefcase,
  MOD_06_DECISION_AI: Network,
  MOD_07_GOVERNANCE: Database,
  MOD_08_AUTONOMOUS_TRADING: Bot,
};

const MODULE_NAV_GROUP_LABEL = `Modul Utama WealthRio`;

const NAV_GROUPS: NavGroup[] = [
  {
    label: MODULE_NAV_GROUP_LABEL,
    items: UNIFIED_MODULE_NAV_ITEMS.map((item) => ({
      ...item,
      icon: MODULE_NAV_ICONS[item.moduleId],
    })),
  },
  {
    label: 'Akses Cepat & Pengetahuan',
    items: [
      {
        to: '/theory-hub',
        label: 'Pustaka 4.000 Teori',
        icon: Library,
        matchPrefixes: ['/theory-hub'],
      },
      {
        to: '/governance-center/knowledge',
        label: 'Pusat Pengetahuan & Rumus',
        icon: BookOpenCheck,
        matchPrefixes: ['/governance-center/knowledge', '/learning', '/academy', '/visual-legend'],
      },
      {
        to: '/governance-center/system-audit',
        label: 'Audit & Atlas Sistem',
        icon: ShieldCheck,
        matchPrefixes: ['/governance-center/system-audit', '/governance-center/system-atlas', '/system-audit', '/system-atlas'],
      },
      {
        to: '/governance-center/settings',
        label: 'Pengaturan Terminal',
        icon: Settings,
        matchPrefixes: ['/governance-center/settings', '/settings'],
      },
    ],
  },
];

const MOBILE_PRIMARY_ROUTES = ['/portfolio-office', '/market-opportunity', '/equity-research', '/decision-command'];

export function TerminalShell({ children }: { children: React.ReactNode }) {
  const {
    theme,
    toggleTheme,
    workspaceUser,
    workspaceUsers,
    switchWorkspaceUser,
    createWorkspaceUser,
    renameWorkspaceUser,
    deleteWorkspaceUser,
    notify,
    stocks,
    portfolios,
    activePortfolio,
    activePortfolioId,
    setActivePortfolioId,
    authLoading,
    overview,
    syncingLive,
    syncLiveMarket,
    lastSyncedAt,
    toasts,
    dismissToast,
    uiPreferences,
    updateUiPreferences,
    unreadNotificationCount,
  } = useTerminal();

  const navigate = useNavigate();
  const location = useLocation();
  const engineStatus = useEngineStatus(45_000);
  const { appVersion, updateState, openUpdateCenter } = useDesktopUpdater();
  const { status: pinStatus, lockApp } = useSecurity();
  const hasPendingUpdate = updateState.status === 'available' || updateState.status === 'downloaded';
  const collapsed = uiPreferences.interface.sidebarCollapsed;
  const setCollapsed = (nextOrUpdater: boolean | ((prev: boolean) => boolean)) => {
    void updateUiPreferences((prev) => ({
      ...prev,
      interface: {
        ...prev.interface,
        sidebarCollapsed:
          typeof nextOrUpdater === 'function'
            ? nextOrUpdater(prev.interface.sidebarCollapsed)
            : nextOrUpdater,
      },
    }));
  };

  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [quickTrade, setQuickTrade] = useState<QuickTradePayload | null>(null);

  useEffect(() => {
    const onQuickTrade = (e: Event) => {
      const detail = (e as CustomEvent<QuickTradePayload>).detail;
      if (detail?.symbol) {
        setQuickTrade(detail);
      }
    };
    window.addEventListener(QUICK_TRADE_EVENT, onQuickTrade);
    return () => window.removeEventListener(QUICK_TRADE_EVENT, onQuickTrade);
  }, []);
  const [notifOpen, setNotifOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [navFilter, setNavFilter] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    () => new Set([MODULE_NAV_GROUP_LABEL, 'Akses Cepat & Pengetahuan'])
  );
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery, 140);
  const [searchOpen, setSearchOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newPortfolioName, setNewPortfolioName] = useState('');
  const [newInitialCash, setNewInitialCash] = useState('');
  const [newUserId, setNewUserId] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserName, setEditingUserName] = useState('');
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const userMenuWrapRef = useRef<HTMLDivElement | null>(null);

  const activeUnifiedModule = useMemo(
    () => resolveUnifiedModuleFromPath(location.pathname),
    [location.pathname]
  );

  const activeNavMeta = useMemo(
    () => ({
      groupLabel: `Modul ${activeUnifiedModule.code}`,
      itemLabel: activeUnifiedModule.shortTitle,
    }),
    [activeUnifiedModule]
  );

  const toggleNavGroup = (label: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const workspaceMode = uiPreferences.interface.workspaceMode ?? 'ESSENTIAL';
  const isProMode = workspaceMode === 'PRO';
  const toggleWorkspaceMode = () => {
    void updateUiPreferences((prev) => ({
      ...prev,
      interface: {
        ...prev.interface,
        workspaceMode: prev.interface.workspaceMode === 'PRO' ? 'ESSENTIAL' : 'PRO',
      },
    }));
  };

  const hiddenProModulesCount = useMemo(
    () =>
      isProMode
        ? 0
        : UNIFIED_MODULE_NAV_ITEMS.filter(
            (item) => item.tier === 'PRO' && item.moduleId !== activeUnifiedModule.id
          ).length,
    [isProMode, activeUnifiedModule.id]
  );

  const filteredNavGroups = useMemo(() => {
    const q = navFilter.trim().toLowerCase();
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((it) => {
        if (q) {
          return (
            it.label.toLowerCase().includes(q) ||
            g.label.toLowerCase().includes(q) ||
            it.to.toLowerCase().includes(q)
          );
        }
        if (!isProMode && it.tier === 'PRO' && it.moduleId !== activeUnifiedModule.id) {
          return false;
        }
        return true;
      }),
    })).filter((g) => g.items.length > 0);
  }, [navFilter, isProMode, activeUnifiedModule.id]);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (ev: MessageEvent) => {
      if (ev.data && ev.data.type === 'wt:navigate' && typeof ev.data.route === 'string') {
        navigate(ev.data.route);
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [navigate]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (authLoading || portfolios.length === 0) return;
    if (!location.pathname.startsWith('/portfolio/')) return;
    const routeId = location.pathname.slice('/portfolio/'.length).split('/')[0];
    if (routeId && !portfolios.some((p) => p.id === routeId)) {
      const targetId = activePortfolio?.id ?? portfolios[0].id;
      navigate(`/portfolio/${targetId}`, { replace: true });
    }
  }, [workspaceUser.id, portfolios, activePortfolio?.id, authLoading, location.pathname, navigate]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (userMenuWrapRef.current && !userMenuWrapRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
        setEditingUserId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return stocks.slice(0, 6);
    return stocks
      .filter(
        (s) =>
          s.symbol.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.sectorName.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [debouncedSearch, stocks]);

  const ihsg = overview?.indices.find((i) => i.symbol === '^JKSE');
  const marketStrip = useMemo(
    () => computeMarketStripSnapshot(overview, stocks),
    [overview, stocks]
  );
  const moverTicker = useMemo(() => {
    const gainers = (overview?.topGainers ?? []).slice(0, 6).map((g: any) => ({ symbol: g.symbol as string, changePct: Number(g.changePct ?? 0), up: true }));
    const losers = ((overview as any)?.topLosers ?? []).slice(0, 4).map((l: any) => ({ symbol: l.symbol as string, changePct: Number(l.changePct ?? 0), up: false }));
    const merged = [...gainers, ...losers].filter((m) => m.symbol);
    return merged.length ? merged : gainers;
  }, [overview]);
  const [moverIdx, setMoverIdx] = useState(0);
  useEffect(() => {
    if (moverTicker.length <= 1) return;
    const t = window.setInterval(() => setMoverIdx((i) => (i + 1) % moverTicker.length), 2200);
    return () => window.clearInterval(t);
  }, [moverTicker.length]);
  useEffect(() => { setMoverIdx(0); }, [moverTicker.length]);

  const syncedTimeShort = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      })
    : null;

  const isSecondaryMobileRoute = !MOBILE_PRIMARY_ROUTES.some(
    (prefix) => location.pathname === prefix || location.pathname.startsWith(`${prefix}/`)
  );

  const userInitial = (workspaceUser.name || 'U').trim().charAt(0).toUpperCase();

  const surfaceStyle = uiPreferences.interface.surfaceStyle;
  const density = uiPreferences.interface.density;

  const toggleSurfaceFx = () => {
    void updateUiPreferences((prev) => ({
      ...prev,
      interface: {
        ...prev.interface,
        surfaceStyle: prev.interface.surfaceStyle === 'glass' ? 'terminal' : 'glass',
      },
    }));
  };

  const cycleDensity = () => {
    const order: UiDensity[] = ['compact', 'default', 'comfortable'];
    const next = order[(order.indexOf(density) + 1) % order.length];
    void updateUiPreferences((prev) => ({
      ...prev,
      interface: { ...prev.interface, density: next },
    }));
  };

  return (
    <div
      className={`wt-dvh-shell wt-ambient-canvas flex text-[var(--wt-text)] ${
        surfaceStyle === 'terminal' ? 'wt-fx-matte' : ''
      }`}
    >
      <TerminalScrollProgress />
      <div className="wt-grain-overlay" aria-hidden="true" />

      {/* Mobile drawer overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: MOTION_EASE }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Floating Liquid Glass SideNavigation (Desktop) + Slide Drawer (Mobile) */}
      <aside
        className={`print:hidden fixed lg:sticky top-0 lg:top-1.5 left-0 z-50 h-[100dvh] lg:h-[calc(100dvh-0.75rem)] lg:m-1.5 lg:mr-0 flex flex-col wt-glass-rail rounded-none lg:rounded-lg overflow-hidden transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] wt-safe-top wt-safe-bottom ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'w-[60px]' : 'w-[222px]'} shrink-0`}
        aria-label="Navigasi Utama"
      >
        {/* Brand Header */}
        <div className="h-[46px] lg:h-[42px] px-2.5 flex items-center justify-between border-b border-[var(--wt-border)] shrink-0">
          <Link
            to="/portfolio-office"
            className="flex items-center gap-2 min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]/40"
            aria-label="WealthRio Beranda"
          >
            <div className="w-7 h-7 rounded-md bg-gradient-to-br from-[#FFE066] via-[#FFB224] to-[#FF6A1A] text-[#1A1205] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(255,154,31,0.45)] ring-1 ring-[#FFD06A]/50">
              <span className="font-mono font-bold text-[11px] tracking-tight">WR</span>
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-heading font-bold text-[14px] tracking-tight leading-tight wt-gold-grad-text truncate">
                  WealthRio
                </div>
                <div className="text-[10px] font-medium text-[var(--wt-muted)] leading-tight truncate">
                  Terminal Investasi BEI
                </div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Perluas bilah sisi' : 'Ciutkan bilah sisi'}
            className="hidden lg:flex items-center justify-center w-6 h-6 rounded-md border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]/40"
          >
            {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu navigasi"
            className="lg:hidden min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg text-[var(--wt-muted)] hover:bg-[var(--wt-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-cyan)]/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Portfolio Switcher inside Drawer */}
        {!collapsed && portfolios.length > 0 && (
          <div className="sm:hidden px-3 py-2 border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]">
            <label htmlFor="mobile-portfolio-select" className="block text-[10px] font-medium text-[var(--wt-muted)] mb-1">
              Portofolio Aktif
            </label>
            <select
              id="mobile-portfolio-select"
              value={activePortfolioId}
              onChange={(e) => setActivePortfolioId(e.target.value)}
              className="wt-select w-full !h-9"
            >
              {portfolios.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* IHSG Live Benchmark Micro-Tile inside SideNavigation */}
        {!collapsed && ihsg && (
          <div className="px-2.5 py-1.5 border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/65">
            <div className="flex items-center justify-between text-[10px] gap-1">
              <span className="font-semibold text-[var(--wt-muted)]">IHSG (^JKSE)</span>
              <div className="flex items-center gap-1">
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    ihsg.changePct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                  }`}
                >
                  {formatPct(ihsg.changePct)}
                </span>
                <button
                  type="button"
                  onClick={() => syncLiveMarket()}
                  disabled={syncingLive}
                  aria-label="Sinkronkan data live BEI"
                  title="Sinkronkan harga live IHSG & saham BEI"
                  className="p-0.5 rounded text-[var(--wt-muted)] hover:text-[var(--wt-blue)] disabled:opacity-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]/40"
                >
                  <RefreshCw className={`w-2.5 h-2.5 ${syncingLive ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between mt-0.5">
              <span className="font-mono tabular-nums text-[12.5px] font-bold text-[var(--wt-text)] leading-tight">
                {ihsg.close.toLocaleString('id-ID', { maximumFractionDigits: 2 })}
              </span>
              <span className="font-mono tabular-nums text-[9.5px] text-[var(--wt-muted)]">
                {ihsg.priceDate ?? '—'}
              </span>
            </div>
          </div>
        )}

        {/* Sidebar Quick Module Filter (OpenUI5 SideNavigation Search) */}
        {!collapsed && (
          <div className="px-2 pt-1.5 pb-0.5 shrink-0">
            <div className="relative">
              <Search className="w-3 h-3 text-[var(--wt-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={navFilter}
                onChange={(e) => setNavFilter(e.target.value)}
                placeholder="Filter modul..."
                aria-label="Filter menu navigasi modul"
                className="wt-input w-full !h-7 pl-7 pr-5 text-[11px]"
              />
              {navFilter && (
                <button
                  type="button"
                  onClick={() => setNavFilter('')}
                  aria-label="Hapus filter menu"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--wt-muted)] hover:text-[var(--wt-text)]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Collapsible OpenUI5 Navigation Groups */}
        <nav className="flex-1 overflow-y-auto py-1 px-1.5 space-y-1">
          {filteredNavGroups.map((group) => {
            const isSearching = navFilter.trim().length > 0;
            const isOpen = collapsed || isSearching || expandedGroups.has(group.label);
            return (
              <div key={group.label} className="space-y-0.5">
                {!collapsed && (
                  <button
                    type="button"
                    onClick={() => toggleNavGroup(group.label)}
                    aria-expanded={isOpen}
                    className="w-full px-2 py-1 rounded flex items-center justify-between gap-1 text-[9.5px] font-semibold uppercase tracking-[0.05em] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]/40"
                  >
                    <span className="truncate text-left">{group.label}</span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <span className="font-mono tabular-nums text-[9.5px] text-[var(--wt-muted)]">
                        {group.items.length}
                      </span>
                      <ChevronDown
                        className={`w-3 h-3 transition-transform duration-150 ${isOpen ? 'rotate-0' : '-rotate-90'}`}
                      />
                    </span>
                  </button>
                )}
                <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.ul
                    key={`nav-group-${group.label}`}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18, ease: MOTION_EASE }}
                    className="space-y-0.5 overflow-hidden"
                  >
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isQuickAccessRoute =
                        location.pathname.startsWith('/governance-center/knowledge') ||
                        location.pathname.startsWith('/governance-center/system-audit') ||
                        location.pathname.startsWith('/governance-center/system-atlas') ||
                        location.pathname.startsWith('/governance-center/settings') ||
                        location.pathname.startsWith('/learning') ||
                        location.pathname.startsWith('/academy') ||
                        location.pathname.startsWith('/visual-legend') ||
                        location.pathname.startsWith('/theory-hub') ||
                        location.pathname.startsWith('/system-audit') ||
                        location.pathname.startsWith('/system-atlas') ||
                        location.pathname.startsWith('/settings');
                      const itemIsActive = item.moduleId
                        ? activeUnifiedModule.id === item.moduleId &&
                          !(item.moduleId === 'MOD_07_GOVERNANCE' && isQuickAccessRoute)
                        : (item.matchPrefixes ?? [item.to]).some(
                            (prefix) =>
                              location.pathname === prefix || location.pathname.startsWith(`${prefix}/`)
                          );
                      return (
                        <li key={item.to}>
                          <NavLink
                            to={item.to}
                            title={collapsed ? item.label : undefined}
                            onMouseEnter={() => prefetchRouteChunk(item.to)}
                            onFocus={() => prefetchRouteChunk(item.to)}
                            onPointerDown={() => prefetchRouteChunk(item.to)}
                            className={() =>
                              `relative flex items-center ${collapsed ? 'justify-center px-1.5' : 'gap-2 px-2'} min-h-[34px] lg:min-h-0 lg:h-[26px] rounded-md text-[11.5px] transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]/40 wt-press ${
                                itemIsActive
                                  ? 'ui5-sidenav-item-active ui5-sidenav-item-active-motion'
                                  : 'font-medium text-[var(--wt-muted)] hover:bg-[var(--wt-elevated)] hover:text-[var(--wt-text)]'
                              }`
                            }
                          >
                            {itemIsActive && (
                              <motion.span
                                layoutId="wt-sidebar-active-indicator"
                                transition={MOTION_SPRINGS.tab}
                                aria-hidden="true"
                                className="wt-sidenav-active-pill"
                              />
                            )}
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                            {!collapsed && item.tier === 'PRO' && (
                              <span className="text-[9px] font-mono px-1 rounded bg-[var(--wt-blue)]/10 text-[var(--wt-blue-text)] shrink-0">
                                Pro
                              </span>
                            )}
                          </NavLink>
                        </li>
                      );
                    })}
                    {!collapsed && !isSearching && group.label === MODULE_NAV_GROUP_LABEL && (
                      <li className="pt-0.5">
                        <button
                          type="button"
                          onClick={toggleWorkspaceMode}
                          className="w-full px-2 py-1 rounded-md border border-dashed border-[var(--wt-border)] text-[10.5px] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:border-[var(--wt-blue)] flex items-center justify-between transition-colors wt-press"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            {isProMode ? (
                              <Layers className="w-3 h-3 text-[var(--wt-blue)] shrink-0" />
                            ) : (
                              <Sparkles className="w-3 h-3 text-[var(--wt-blue)] shrink-0" />
                            )}
                            <span className="truncate">
                              {isProMode
                                ? 'Mode Ringkas (Sembunyikan Pro)'
                                : `Mode Lanjutan (+${hiddenProModulesCount} Modul Pro)`}
                            </span>
                          </span>
                        </button>
                      </li>
                    )}
                  </motion.ul>
                )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* Active Workspace User Card & Release Version Footer */}
        {!collapsed && (
          <div className="p-2 border-t border-[var(--wt-border)] bg-[var(--wt-elevated)]/55 space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-[var(--wt-blue-fill)] text-white font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                {userInitial}
              </div>
              <div className="min-w-0 text-[10.5px] text-[var(--wt-muted)]">
                <div className="font-semibold text-[var(--wt-text)] leading-tight truncate">
                  {workspaceUser.name}
                </div>
                <div className="font-mono text-[9.5px] leading-tight truncate">
                  {activePortfolio ? `${activePortfolio.name}` : `ID · ${workspaceUser.id}`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openUpdateCenter('updates')}
              data-testid="sidebar-version-button"
              aria-label={`WealthRio versi ${appVersion} — Buka Update Center`}
              className="w-full px-2 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] hover:border-[var(--wt-blue)] flex items-center justify-between text-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]/40"
            >
              <span className="font-mono tabular-nums font-medium text-[var(--wt-text)] truncate">
                v{appVersion}
              </span>
              <span
                className={`font-mono text-[9.5px] font-semibold shrink-0 ${
                  hasPendingUpdate ? 'text-[var(--wt-blue)]' : 'text-[var(--wt-muted)]'
                }`}
              >
                {hasPendingUpdate ? 'Update' : 'Cek Update'}
              </span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 relative z-[2]">
        {/* Top Command ShellBar */}
        <header
          className={`print:hidden ${
            uiPreferences.interface.stickyHeader ? 'sticky top-0 lg:top-1.5 z-30 wt-sticky-header' : 'relative z-20 lg:mt-1.5'
          } wt-safe-top ui5-shellbar lg:mx-3 lg:rounded-lg`}
        >
          <div className="h-[44px] lg:h-[40px] px-2.5 lg:px-3 flex items-center justify-between gap-2">
            {/* Left Zone: Mobile toggle + Route Context Breadcrumb + Global Stock Search */}
            <div className="flex items-center gap-1.5 lg:gap-2 flex-1 min-w-0 max-w-xl" ref={searchWrapRef}>
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-muted)] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]/40"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[10.5px] shrink-0 max-w-[190px] whitespace-nowrap">
                <span className="text-[var(--wt-muted)] shrink-0">{activeNavMeta.groupLabel.split(' ')[0]}</span>
                <span className="text-[var(--wt-border-strong)]" aria-hidden="true">/</span>
                <span className="font-semibold text-[var(--wt-text)] truncate">{activeNavMeta.itemLabel}</span>
              </div>

              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-[var(--wt-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <label htmlFor="global-stock-search" className="sr-only">
                  Cari emiten BEI berdasarkan ticker atau nama perusahaan
                </label>
                <input
                  id="global-stock-search"
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchResults.length > 0) {
                      navigate(`/stocks/${searchResults[0].symbol}`);
                      setSearchOpen(false);
                      setSearchQuery('');
                    } else if (e.key === 'Escape') {
                      setSearchOpen(false);
                    }
                  }}
                  placeholder="Cari saham BEI (BBCA, BMRI, TLKM...)"
                  className="wt-input w-full !h-9 sm:!h-7 pl-8 pr-2 text-[11.5px] placeholder:text-[var(--wt-muted)]"
                />

                {searchOpen && searchResults.length > 0 && (
                  <div className="absolute left-0 right-0 top-8 z-50 wt-glass-strong rounded-lg border border-[var(--wt-border-strong)] shadow-xl max-h-80 overflow-y-auto">
                    {searchResults.map((s) => (
                      <button
                        key={s.symbol}
                        type="button"
                        onClick={() => {
                          navigate(`/stocks/${s.symbol}`);
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full px-3 py-1.5 flex items-center justify-between text-left hover:bg-[var(--wt-elevated)] border-b last:border-b-0 border-[var(--wt-border)] transition-colors duration-120"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-[var(--wt-blue)]">
                              {s.symbol}
                            </span>
                            <span className="text-[11px] text-[var(--wt-muted)] truncate">
                              {s.sectorName}
                            </span>
                          </div>
                          <div className="text-[11.5px] text-[var(--wt-text)] truncate">{s.name}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-[11.5px] font-medium">{formatIDR(s.close)}</div>
                          <div
                            className={`font-mono tabular-nums text-[10.5px] font-semibold ${
                              s.changePct >= 0
                                ? 'text-[var(--wt-positive)]'
                                : 'text-[var(--wt-negative)]'
                            }`}
                          >
                            {formatPct(s.changePct)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                data-testid="command-palette-trigger"
                onClick={() => setCommandOpen(true)}
                title="Command Center (Ctrl+K / Cmd+K)"
                aria-label="Buka Command Center (Ctrl+K)"
                className="hidden sm:inline-flex wt-btn-secondary !h-7 !px-1.5 gap-1 font-mono text-[10px] text-[var(--wt-muted)]"
              >
                <Command className="w-3 h-3" />
                <span>K</span>
              </button>
            </div>

            {/* Right Zone: Grouped Desktop Utility & Workspace Controls */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="header-workspace-mode-toggle"
                onClick={toggleWorkspaceMode}
                title={
                  isProMode
                    ? 'Mode Lanjutan Aktif — klik untuk kembali ke Mode Ringkas'
                    : 'Mode Ringkas Aktif — klik untuk buka fitur kuantitatif & analitik lanjutan'
                }
                aria-label={isProMode ? 'Ubah ke Mode Ringkas' : 'Ubah ke Mode Lanjutan'}
                className={`hidden md:inline-flex items-center gap-1 rounded-md border px-2 h-7 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                  isProMode
                    ? 'border-[var(--wt-blue)]/45 bg-[var(--wt-blue)]/10 text-[var(--wt-blue-text)]'
                    : 'border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:border-[var(--wt-blue)]'
                }`}
              >
                {isProMode ? (
                  <>
                    <Sparkles className="w-3 h-3 text-[var(--wt-blue)]" />
                    <span>Lanjutan</span>
                  </>
                ) : (
                  <>
                    <Layers className="w-3 h-3" />
                    <span>Ringkas</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="header-engine-status-dot"
                onClick={() => void engineStatus.refresh()}
                title={engineStatus.tooltip}
                aria-label={engineStatus.tooltip}
                className="inline-flex items-center justify-center wt-btn-secondary !h-9 !w-9 sm:!h-7 sm:!w-auto sm:!px-2 sm:!min-h-0 gap-1"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    engineStatus.status === 'checking'
                      ? 'bg-[var(--wt-muted)] animate-pulse'
                      : engineStatus.status === 'connected'
                        ? 'bg-[var(--wt-positive)]'
                        : engineStatus.status === 'degraded'
                          ? 'bg-[var(--wt-warning)]'
                          : 'bg-[var(--wt-negative)]'
                  }`}
                  aria-hidden="true"
                />
                <span className="hidden xl:inline font-mono text-[10px] text-[var(--wt-muted)]">
                  Py
                </span>
              </button>

              <div className="hidden sm:block">
                <SystemHealthControl />
              </div>

              <span className="hidden lg:block h-4 w-px bg-[var(--wt-border)] mx-0.5" aria-hidden="true" />

              <button
                type="button"
                data-testid="header-save-backup-trigger"
                onClick={() => setBackupModalOpen(true)}
                aria-label="Simpan Data & Backup Google Drive"
                title="Simpan Data & Backup Google Drive"
                className="wt-btn-secondary !h-9 !w-9 sm:!h-7 sm:!w-auto sm:!px-2 sm:!min-h-0 gap-1"
              >
                <CloudUpload className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                <span className="hidden 2xl:inline text-[11px] font-medium">Backup</span>
              </button>

              <CloudSyncControl />

              <button
                type="button"
                data-testid="update-center-trigger"
                onClick={() => openUpdateCenter('updates')}
                aria-label={`Update Center WealthRio v${appVersion}`}
                title={`Update Center WealthRio v${appVersion}`}
                className="relative wt-btn-secondary !h-9 !w-9 sm:!h-7 sm:!w-7 sm:!min-h-0 !px-0"
              >
                <Download className="w-3.5 h-3.5" />
                {hasPendingUpdate && (
                  <span
                    className="absolute top-1 right-1 sm:top-0.5 sm:right-0.5 w-1.5 h-1.5 rounded-full bg-[var(--wt-blue-fill)]"
                    aria-hidden="true"
                  />
                )}
              </button>

              <button
                type="button"
                data-testid="notification-bell-button"
                onClick={() => setNotifOpen(true)}
                aria-label={`Pusat Notifikasi (${unreadNotificationCount} belum dibaca)`}
                title="Pusat Notifikasi & Smart Alerts"
                className="relative wt-btn-secondary !h-9 !w-9 sm:!h-7 sm:!w-7 sm:!min-h-0 !px-0"
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadNotificationCount > 0 && (
                  <span
                    data-testid="notification-unread-badge"
                    className="absolute -top-0.5 -right-0.5 sm:-top-1 sm:-right-1 min-w-[15px] h-3.5 px-1 rounded-full bg-[var(--wt-negative)] text-white font-mono text-[9px] font-bold flex items-center justify-center"
                  >
                    {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                  </span>
                )}
              </button>

              <span className="hidden sm:block h-4 w-px bg-[var(--wt-border)] mx-0.5" aria-hidden="true" />

              <div className="hidden sm:flex items-center">
                <label htmlFor="active-portfolio-select" className="sr-only">
                  Pilih portofolio aktif
                </label>
                <select
                  id="active-portfolio-select"
                  value={activePortfolioId}
                  onChange={(e) => setActivePortfolioId(e.target.value)}
                  className="wt-select !h-7 text-[11px] max-w-[150px] lg:max-w-[175px]"
                >
                  {portfolios.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {pinStatus?.pinConfigured && (
                <button
                  type="button"
                  data-testid="shell-lock-app-btn"
                  onClick={lockApp}
                  aria-label="Kunci aplikasi dengan PIN"
                  title="Kunci Aplikasi dengan PIN"
                  className="wt-btn-secondary !h-9 !w-9 sm:!h-7 sm:!w-7 sm:!min-h-0 !px-0"
                >
                  <Lock className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Ubah ke Morning Horizon Terang' : 'Ubah ke Evening Horizon Gelap'}
                title={theme === 'dark' ? 'Morning Horizon Terang' : 'Evening Horizon Gelap'}
                className="wt-btn-secondary !h-9 !w-9 sm:!h-7 sm:!w-7 sm:!min-h-0 !px-0"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>

              <div className="relative" ref={userMenuWrapRef}>
                <button
                  type="button"
                  data-testid="workspace-user-switcher"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-expanded={userMenuOpen}
                  aria-label={`Profil user aktif: ${workspaceUser.name}`}
                  className="wt-btn-secondary !h-9 sm:!h-7 sm:!min-h-0 !px-2 max-w-[84px] sm:max-w-[145px]"
                >
                  <User className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
                  <span className="truncate text-[11px] font-medium">{workspaceUser.name}</span>
                  <ChevronDown className="w-3 h-3 shrink-0 opacity-70" />
                </button>

                {userMenuOpen && (
                  <div
                    className="absolute right-0 top-10 z-50 w-[min(calc(100vw-1rem),20rem)] rounded-xl wt-glass-strong shadow-xl p-3 space-y-2.5 text-xs"
                    data-testid="workspace-user-menu"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--wt-border)] pb-2 gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--wt-text)]">
                          Workspace &amp; Portofolio Per User
                        </div>
                        <div className="text-[10px] text-[var(--wt-muted)]">
                          Ganti user otomatis mengganti portofolio aktif
                        </div>
                        {activePortfolio && (
                          <div className="mt-1 font-mono text-[10px] text-[var(--wt-blue)] truncate">
                            Aktif: {activePortfolio.name} · {formatCompactIDR(activePortfolio.summary.totalValue)}
                          </div>
                        )}
                      </div>
                    </div>

                    {portfolios.length > 0 && (
                      <div className="sm:hidden pb-1.5 border-b border-[var(--wt-border)]">
                        <label htmlFor="menu-portfolio-select" className="block text-[10px] font-medium text-[var(--wt-muted)] mb-1">
                          Portofolio Milik {workspaceUser.name}
                        </label>
                        <select
                          id="menu-portfolio-select"
                          value={activePortfolioId}
                          onChange={(e) => setActivePortfolioId(e.target.value)}
                          className="wt-select w-full !h-8 text-xs"
                        >
                          {portfolios.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-1 max-h-52 overflow-y-auto">
                      {workspaceUsers.map((u) => {
                        const isActive = u.id === workspaceUser.id;
                        const isEditing = editingUserId === u.id;
                        return (
                          <div
                            key={u.id}
                            className={`flex items-center justify-between gap-1.5 p-2 rounded-lg border transition-colors ${
                              isActive
                                ? 'border-[var(--wt-blue)]/45 bg-[var(--wt-blue-soft)]'
                                : 'border-transparent hover:bg-[var(--wt-elevated)]'
                            }`}
                          >
                            {isEditing ? (
                              <form
                                className="flex-1 flex items-center gap-1"
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  renameWorkspaceUser(u.id, editingUserName);
                                  setEditingUserId(null);
                                }}
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingUserName}
                                  onChange={(e) => setEditingUserName(e.target.value)}
                                  aria-label="Ubah nama user"
                                  className="wt-input !h-7 flex-1 text-xs"
                                />
                                <button type="submit" className="wt-btn-primary !h-7 !px-2 text-[11px]">
                                  Simpan
                                </button>
                              </form>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    switchWorkspaceUser(u.id);
                                    setUserMenuOpen(false);
                                  }}
                                  className="flex-1 min-w-0 text-left flex items-center gap-2"
                                >
                                  <span
                                    className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                                      isActive
                                        ? 'bg-[var(--wt-blue-fill)] text-white'
                                        : 'bg-[var(--wt-elevated)] text-[var(--wt-muted)] border border-[var(--wt-border)]'
                                    }`}
                                  >
                                    {isActive ? <Check className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="font-medium text-[var(--wt-text)] truncate">
                                      {u.name}
                                    </div>
                                    <div className="font-mono text-[10px] text-[var(--wt-muted)] truncate">
                                      {u.id}
                                    </div>
                                  </div>
                                </button>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    title="Salin ID User"
                                    aria-label={`Salin ID ${u.name}`}
                                    onClick={() => {
                                      navigator.clipboard?.writeText(u.id).catch(() => {});
                                      notify('info', `ID User "${u.id}" disalin.`);
                                    }}
                                    className="p-1.5 rounded text-[var(--wt-muted)] hover:text-[var(--wt-text)]"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Ubah Nama User"
                                    aria-label={`Ubah nama ${u.name}`}
                                    onClick={() => {
                                      setEditingUserId(u.id);
                                      setEditingUserName(u.name);
                                    }}
                                    className="p-1.5 rounded text-[var(--wt-muted)] hover:text-[var(--wt-blue)]"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  {workspaceUsers.length > 1 && (
                                    <button
                                      type="button"
                                      title="Hapus Profil User"
                                      aria-label={`Hapus ${u.name}`}
                                      onClick={() => deleteWorkspaceUser(u.id)}
                                      className="p-1.5 rounded text-[var(--wt-muted)] hover:text-[var(--wt-negative)]"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {showAddUser ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!newUserName.trim() || creatingUser) return;
                          setCreatingUser(true);
                          try {
                            const cashVal = newInitialCash.trim() ? Number(newInitialCash) : undefined;
                            await createWorkspaceUser(newUserName, newUserId || undefined, {
                              portfolioName: newPortfolioName.trim() || undefined,
                              initialCash: cashVal && Number.isFinite(cashVal) && cashVal > 0 ? cashVal : undefined,
                            });
                            setNewUserName('');
                            setNewPortfolioName('');
                            setNewInitialCash('');
                            setNewUserId('');
                            setShowAddUser(false);
                            setUserMenuOpen(false);
                          } catch {
                            // error toast handled by context
                          } finally {
                            setCreatingUser(false);
                          }
                        }}
                        className="pt-2 border-t border-[var(--wt-border)] space-y-2"
                      >
                        <div>
                          <label htmlFor="new-ws-user-name" className="block text-[10px] font-medium text-[var(--wt-muted)] mb-1">
                            Nama User Baru
                          </label>
                          <input
                            id="new-ws-user-name"
                            type="text"
                            required
                            minLength={2}
                            maxLength={60}
                            value={newUserName}
                            onChange={(e) => setNewUserName(e.target.value)}
                            placeholder="Contoh: Budi / Keluarga"
                            className="wt-input w-full !h-8 text-xs"
                          />
                        </div>
                        <div>
                          <label htmlFor="new-ws-port-name" className="block text-[10px] font-medium text-[var(--wt-muted)] mb-1">
                            Nama Portofolio Awal (Opsional)
                          </label>
                          <input
                            id="new-ws-port-name"
                            type="text"
                            maxLength={80}
                            value={newPortfolioName}
                            onChange={(e) => setNewPortfolioName(e.target.value)}
                            placeholder={`Portofolio ${newUserName.trim() || 'Baru'}`}
                            className="wt-input w-full !h-8 text-xs"
                          />
                        </div>
                        <div>
                          <label htmlFor="new-ws-init-cash" className="block text-[10px] font-medium text-[var(--wt-muted)] mb-1">
                            Modal Kas Awal RDN (IDR, Opsional)
                          </label>
                          <input
                            id="new-ws-init-cash"
                            type="number"
                            min={0}
                            step="100000"
                            value={newInitialCash}
                            onChange={(e) => setNewInitialCash(e.target.value)}
                            placeholder="Contoh: 25000000"
                            className="wt-input w-full !h-8 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label htmlFor="new-ws-user-id" className="block text-[10px] font-medium text-[var(--wt-muted)] mb-1">
                            ID User Kustom (Opsional, muat ulang data lama)
                          </label>
                          <input
                            id="new-ws-user-id"
                            type="text"
                            maxLength={48}
                            value={newUserId}
                            onChange={(e) => setNewUserId(e.target.value)}
                            placeholder="Otomatis jika dikosongkan"
                            className="wt-input w-full !h-8 font-mono text-xs"
                          />
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setShowAddUser(false)}
                            className="wt-btn-secondary !h-7 !px-2.5 text-[11px]"
                          >
                            Batal
                          </button>
                          <button type="submit" disabled={creatingUser} className="wt-btn-primary !h-7 !px-3 text-[11px]">
                            {creatingUser ? 'Membuat...' : 'Buat & Masuk'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => setShowAddUser(true)}
                          className="wt-btn-primary w-full !h-8 text-xs"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Tambah / Muat User Lain</span>
                        </button>
                        <button
                          type="button"
                          data-testid="density-cycle-toggle"
                          onClick={cycleDensity}
                          className="wt-btn-secondary w-full !h-7.5 justify-between px-2.5 text-[11px]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Sliders className="w-3 h-3" />
                            <span>Kepadatan UI</span>
                          </span>
                          <span className="font-mono font-semibold text-[var(--wt-blue)] uppercase">
                            {density}
                          </span>
                        </button>
                        <button
                          type="button"
                          data-testid="surface-fx-toggle"
                          onClick={toggleSurfaceFx}
                          className="wt-btn-secondary w-full !h-7.5 justify-between px-2.5 text-[11px]"
                        >
                          <span>Tampilan Surface</span>
                          <span className="font-mono font-semibold text-[var(--wt-blue-text)]">
                            {surfaceStyle === 'glass' ? 'Liquid Glass' : 'Matte Terminal'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Compact Market Overview Sub-Bar */}
        {uiPreferences.dashboard.showMarketOverview && (
          <div
            data-testid="market-overview-strip"
            aria-label="Strip Ringkasan Pasar BEI"
            className="print:hidden lg:mx-3 lg:mt-1.5 rounded-none lg:rounded-lg bg-[var(--wt-glass-bg)] border-b lg:border border-[var(--wt-glass-border)] px-2.5 lg:px-3 wt-fade-up"
          >
            <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-2.5 py-1 overflow-x-auto wt-no-scrollbar text-[10.5px] font-mono tabular-nums whitespace-nowrap">
              <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                <Link
                  to="/market-opportunity/markets"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--wt-blue)] transition-colors"
                >
                  <span className="font-semibold text-[var(--wt-muted)]">IHSG</span>
                  <NumericFlash value={marketStrip.ihsgClose} className="px-0.5 font-semibold text-[var(--wt-text)]">
                    {marketStrip.ihsgClose !== null
                      ? marketStrip.ihsgClose.toLocaleString('id-ID', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })
                      : '—'}
                  </NumericFlash>
                  <NumericFlash
                    value={marketStrip.ihsgChangePct}
                    className={`px-0.5 ${
                      (marketStrip.ihsgChangePct ?? 0) >= 0
                        ? 'text-[var(--wt-positive)] font-semibold'
                        : 'text-[var(--wt-negative)] font-semibold'
                    }`}
                  >
                    {formatPct(marketStrip.ihsgChangePct)}
                  </NumericFlash>
                </Link>
                <span className="text-[var(--wt-muted)]">
                  Vol <strong className="text-[var(--wt-text)] font-medium">{formatCompactVolume(marketStrip.totalVolume)}</strong>
                </span>
                <span className="text-[var(--wt-muted)]">
                  MCap <strong className="text-[var(--wt-text)] font-medium">{formatCompactIDR(marketStrip.totalMarketCap)}</strong>
                </span>
                <span className="text-[var(--wt-muted)]">
                  Naik/Turun{' '}
                  <strong className="text-[var(--wt-positive)] font-medium">{marketStrip.advancers}</strong>
                  /
                  <strong className="text-[var(--wt-negative)] font-medium">{marketStrip.decliners}</strong>
                </span>
              </div>

              {moverTicker.length > 0 && (
                <div className="hidden md:flex items-center gap-2 min-w-0 px-2 py-0.5 rounded border border-[var(--wt-border)] bg-[var(--wt-elevated)]/70 overflow-hidden">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.05em] text-[var(--wt-gold-text)] shrink-0">Movers</span>
                  <span className="h-2.5 w-px bg-[var(--wt-border)] shrink-0" aria-hidden="true" />
                  <div className="min-w-[110px]">
                    {(() => {
                      const m = moverTicker[moverIdx % moverTicker.length];
                      const up = m.up && m.changePct >= 0;
                      return (
                        <span key={`${m.symbol}-${moverIdx}`} className="wt-ticker-swap inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span className="font-semibold text-[var(--wt-text)]">{m.symbol}</span>
                          <span className={up ? 'text-[var(--wt-positive)] font-semibold' : 'text-[var(--wt-negative)] font-semibold'}>
                            {up ? '▲' : '▼'} {formatPct(m.changePct)}
                          </span>
                        </span>
                      );
                    })()}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      marketStrip.isMarketOpen ? 'bg-[var(--wt-positive)] wt-soft-pulse' : 'bg-[var(--wt-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{marketStrip.marketStatusLabel}</span>
                </span>
                <span>
                  Data {marketStrip.latestDate}
                  {syncedTimeShort ? ` ${syncedTimeShort} WIB` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => syncLiveMarket()}
                  disabled={syncingLive}
                  aria-label="Segarkan data pasar BEI"
                  title="Sinkronkan harga live BEI"
                  className="inline-flex items-center gap-1 text-[var(--wt-blue)] hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${syncingLive ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">{syncingLive ? 'Sync...' : 'Sync'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Scrollable Canvas */}
        <main className="flex-1 min-w-0 p-2.5 sm:p-3 lg:px-3 lg:py-2.5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-3 max-w-[1600px] w-full mx-auto space-y-2.5 overflow-x-clip">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
              className="space-y-2.5"
            >
              <ModuleBriefAndInsightBar />
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Persistent Engine Status Bar */}
        <EngineStatusIndicator />
      </div>

      {/* Mobile Sticky Floating Glass Navigation Bar */}
      <nav
        aria-label="Navigasi Cepat Seluler"
        data-testid="mobile-bottom-nav"
        className="print:hidden lg:hidden fixed bottom-0 left-0 right-0 z-30 wt-glass-strong !rounded-none border-t border-[var(--wt-glass-border)] wt-safe-bottom"
      >
        <div className="grid grid-cols-5 h-[52px] sm:h-14 items-center">
          {[
            { to: '/portfolio-office', label: 'Portofolio', icon: Briefcase },
            { to: '/market-opportunity', label: 'Pasar', icon: Globe },
            { to: '/equity-research', label: 'Riset', icon: Microscope },
            { to: '/decision-command', label: 'Keputusan', icon: Network },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center h-full px-1 text-[10px] font-medium tracking-tight transition-colors ${
                    isActive
                      ? 'text-[var(--wt-blue)]'
                      : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && !mobileOpen && !isSecondaryMobileRoute && (
                      <motion.span
                        layoutId="wt-mobile-nav-indicator"
                        transition={MOTION_SPRINGS.tab}
                        className="absolute top-0 left-3 right-3 h-[2.5px] rounded-b-full bg-[var(--wt-blue-fill)]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="w-[18px] h-[18px]" />
                    <span className={`mt-0.5 truncate max-w-full ${isActive ? 'font-semibold' : ''}`}>
                      {tab.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu lainnya"
            className={`relative flex flex-col items-center justify-center h-full px-1 text-[10px] font-medium tracking-tight transition-colors wt-press ${
              isSecondaryMobileRoute || mobileOpen
                ? 'text-[var(--wt-blue)]'
                : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
            }`}
          >
            {(isSecondaryMobileRoute || mobileOpen) && (
              <motion.span
                layoutId="wt-mobile-nav-indicator"
                transition={MOTION_SPRINGS.tab}
                className="absolute top-0 left-3 right-3 h-[2.5px] rounded-b-full bg-[var(--wt-blue-fill)]"
                aria-hidden="true"
              />
            )}
            <Menu className="w-[18px] h-[18px]" />
            <span className="mt-0.5 truncate max-w-full">Lainnya</span>
          </button>
        </div>
      </nav>

      {/* OpenUI5 MessageToast Container */}
      <div
        className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] lg:bottom-4 right-2 sm:right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-1rem)] sm:w-full pointer-events-none"
        aria-live="polite"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.96 }}
              transition={MOTION_SPRINGS.snappy}
              className="pointer-events-auto flex items-start gap-2.5 p-3 rounded-xl wt-glass-strong shadow-xl text-xs"
            >
              {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[var(--wt-positive)] shrink-0 mt-0.5" />}
              {t.type === 'error' && <AlertCircle className="w-4 h-4 text-[var(--wt-negative)] shrink-0 mt-0.5" />}
              {t.type === 'info' && <Info className="w-4 h-4 text-[var(--wt-blue)] shrink-0 mt-0.5" />}
              <div className="flex-1 text-[var(--wt-text)] leading-relaxed">{t.text}</div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Tutup notifikasi"
                className="text-[var(--wt-muted)] hover:text-[var(--wt-text)] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]/40 wt-press"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <CommandPaletteModal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onOpenNotifications={() => setNotifOpen(true)}
      />

      <NotificationDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
      <SaveBackupModal open={backupModalOpen} onClose={() => setBackupModalOpen(false)} />
      <TransactionModal
        open={Boolean(quickTrade)}
        onClose={() => setQuickTrade(null)}
        defaultSymbol={quickTrade?.symbol ?? ''}
        defaultType={quickTrade?.type ?? 'BUY'}
        defaultLots={quickTrade?.lots}
        defaultNotes={quickTrade?.notes ?? ''}
        sourceLabel={quickTrade?.sourceLabel ?? ''}
      />
      <DesktopBridge />
      <GoogleSheetsAutoSyncRunner />
    </div>
  );
}
