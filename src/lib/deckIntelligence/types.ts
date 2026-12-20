export type DeckMode = 'executive' | 'standard' | 'deep' | 'single' | 'storyline';

export type DeckMetric = { label: string; value: string; source?: string; period?: string; url?: string; unit?: string; status?: 'observed' | 'calculated' | 'estimate' | 'missing' };
export type DeckEvidence = { label: string; value: string; source: string; period?: string; url?: string; excerpt?: string; status?: 'observed' | 'calculated' | 'estimate' | 'missing' };

export type DeckContextInput = {
  moduleId: string;
  moduleTitle: string;
  activeTab?: string;
  activeTabLabel?: string;
  subject?: string;
  summary?: string;
  metrics?: DeckMetric[];
  findings?: string[];
  risks?: string[];
  recommendations?: string[];
  evidence?: DeckEvidence[];
  assumptions?: string[];
  generatedAt?: string;
};

export type DeckAdapter = (ctx: Partial<DeckContextInput>) => Partial<DeckContextInput>;
