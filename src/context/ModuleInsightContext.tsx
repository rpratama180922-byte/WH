import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type StrategicInsightTone = 'positive' | 'warning' | 'negative' | 'info';

export interface StrategicInsightPayload {
  verdictBadge: string;
  tone: StrategicInsightTone;
  headline: string;
  summary: string;
  actionPoints: string[];
  actionLink?: { label: string; to: string };
}

interface ModuleInsightContextValue {
  override: StrategicInsightPayload | null;
  setOverride: (val: StrategicInsightPayload | null) => void;
}

const ModuleInsightContext = createContext<ModuleInsightContextValue>({
  override: null,
  setOverride: () => {},
});

export function ModuleInsightProvider({ children }: { children: React.ReactNode }) {
  const [override, setOverride] = useState<StrategicInsightPayload | null>(null);
  const value = useMemo(() => ({ override, setOverride }), [override]);
  return <ModuleInsightContext.Provider value={value}>{children}</ModuleInsightContext.Provider>;
}

/**
 * Memungkinkan modul spesifik (mis. Smart Money Lab, Valuasi, Risiko, Detail Emiten)
 * memperbarui panel Kesimpulan & Strategic Insight secara real-time mengikuti emiten
 * atau hasil perhitungan aktif pengguna.
 */
export function useModuleInsightOverride(payload: StrategicInsightPayload | null, depsKey: string) {
  const { setOverride } = useContext(ModuleInsightContext);
  useEffect(() => {
    setOverride(payload);
    return () => setOverride(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depsKey, setOverride]);
}

export function useActiveModuleInsightOverride(): StrategicInsightPayload | null {
  return useContext(ModuleInsightContext).override;
}
