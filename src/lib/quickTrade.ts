import type { TxType } from './finance.ts';

export interface QuickTradePayload {
  symbol: string;
  type?: TxType;
  lots?: number;
  notes?: string;
  sourceLabel?: string;
}

export const QUICK_TRADE_EVENT = 'wealthrio:quick-trade';

/**
 * Triggers the global one-screen Quick Trade modal from any research,
 * screener, decision, or news panel without prop-drilling.
 */
export function openQuickTrade(payload: QuickTradePayload): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<QuickTradePayload>(QUICK_TRADE_EVENT, { detail: payload }));
}
