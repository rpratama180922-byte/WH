import React from 'react';
import { AlignJustify, ListFilter } from 'lucide-react';

interface DensityToggleProps {
  density: 'comfortable' | 'compact';
  onChange: (d: 'comfortable' | 'compact') => void;
}

export const DensityToggle: React.FC<DensityToggleProps> = ({ density, onChange }) => {
  return (
    <div className="flex items-center space-x-1 bg-[#171e29] p-1 rounded-lg border border-[#232d3f]">
      <button
        onClick={() => onChange('comfortable')}
        className={`px-2.5 py-1 rounded text-xs font-medium transition-all flex items-center space-x-1.5 ${
          density === 'comfortable' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-white'
        }`}
        title="Comfortable row height view"
      >
        <AlignJustify className="w-3.5 h-3.5" />
        <span>Comfort</span>
      </button>
      <button
        onClick={() => onChange('compact')}
        className={`px-2.5 py-1 rounded text-xs font-medium transition-all flex items-center space-x-1.5 ${
          density === 'compact' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-white'
        }`}
        title="High density compact table view for professional traders"
      >
        <ListFilter className="w-3.5 h-3.5" />
        <span>Compact</span>
      </button>
    </div>
  );
};
