import React from 'react';

export type HearingMode = 'dictation' | 'shadowing' | 'bilingual';

interface HearingModeTabsProps {
  selectedMode: HearingMode;
  onSelectMode: (mode: HearingMode) => void;
}

const modes: { id: HearingMode; label: string }[] = [
  { id: 'dictation', label: 'Diktat (Chép chính tả)' },
  { id: 'shadowing', label: 'Shadowing (Nhại giọng)' },
  { id: 'bilingual', label: 'Zweisprachige Untertitel (Phụ đề song ngữ)' },
];

export const HearingModeTabs: React.FC<HearingModeTabsProps> = ({
  selectedMode,
  onSelectMode,
}) => (
  <div className="absolute right-0 top-1/2 grid w-[420px] -translate-y-1/2 grid-cols-3 gap-1 rounded-xl border border-[#9382ff]/20 bg-[#10093a] p-1 text-xs">
    {modes.map((mode) => (
      <button
        key={mode.id}
        type="button"
        onClick={() => onSelectMode(mode.id)}
        className={`flex h-9 min-w-0 items-center justify-center rounded-lg px-2 text-center leading-tight transition-all cursor-pointer ${
          selectedMode === mode.id
            ? 'bg-[#9382ff] font-bold text-[#0d0d19] shadow-xs'
            : 'text-[#928e9f] hover:text-[#f4f0ff]'
        }`}
      >
        {mode.label}
      </button>
    ))}
  </div>
);
