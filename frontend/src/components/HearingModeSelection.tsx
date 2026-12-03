import React from 'react';
import { ChevronRight } from 'lucide-react';
import { HearingLesson } from '../types';
import { HearingMode } from './HearingModeTabs';

interface HearingModeSelectionProps {
  lesson: HearingLesson;
  selectedMode: HearingMode;
  onSelectMode: (mode: HearingMode) => void;
  onCancel: () => void;
  onStart: () => void;
}

const modes: { id: HearingMode; title: string; badge: string }[] = [
  {
    id: 'dictation',
    title: 'Diktat (Chép chính tả)',
    badge: 'Phản xạ chuẩn',
  },
  {
    id: 'shadowing',
    title: 'Shadowing (Nhại giọng)',
    badge: 'Chuẩn phát âm',
  },
  {
    id: 'bilingual',
    title: 'Zweisprachige Untertitel (Phụ đề song ngữ)',
    badge: 'Mở rộng từ vựng',
  },
];

export const HearingModeSelection: React.FC<HearingModeSelectionProps> = ({
  lesson,
  selectedMode,
  onSelectMode,
  onCancel,
  onStart,
}) => (
  <div className="max-w-[560px] mx-auto rounded-3xl border border-[#9382ff]/30 bg-[#060317] p-6 text-[#c9c4d5] shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
    <div className="flex items-center justify-between border-b border-[#9382ff]/15 pb-4">
      <h1 className="flex items-center gap-2 text-base sm:text-lg font-bold text-[#f4f0ff]">
        <span className="h-2.5 w-2.5 rounded-full bg-[#9382ff] animate-pulse" />
        Chọn chế độ luyện nghe
      </h1>
      <button
        type="button"
        onClick={onCancel}
        className="text-xl leading-none text-[#918ea0] hover:text-[#f4f0ff] cursor-pointer"
        aria-label="Đóng"
      >
        ×
      </button>
    </div>

    <div className="mt-4 rounded-2xl border border-[#9382ff]/30 bg-[#10093a]/70 p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-md bg-[#5046e4] px-2 py-0.5 text-[11px] font-bold text-white uppercase font-mono">
          CẤP ĐỘ {lesson.level}
        </span>
        <span className="text-[11px] text-[#9382ff] font-mono font-medium">
          {lesson.category || 'Hội thoại Đức'}
        </span>
      </div>
      <h2 className="mt-2.5 text-base sm:text-lg font-bold text-[#f4f0ff] font-display">
        {lesson.title}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-[#a8a6b7]">{lesson.description}</p>
    </div>

    <div className="mt-4 grid grid-cols-2 gap-3">
      <div className="rounded-xl border border-[#9382ff]/20 bg-[#10093a]/50 p-3">
        <span className="block text-[10px] text-[#918ea0] font-mono">THỜI GIAN:</span>
        <strong className="mt-1 block text-sm text-[#f4f0ff]">⏱ {lesson.duration}</strong>
      </div>
      <div className="rounded-xl border border-[#9382ff]/20 bg-[#10093a]/50 p-3">
        <span className="block text-[10px] text-[#918ea0] font-mono">SỐ LƯỢNG CÂU:</span>
        <strong className="mt-1 block text-sm text-[#f4f0ff]">
          📝 {lesson.sentences?.length || lesson.questionsCount} câu luyện tập
        </strong>
      </div>
    </div>

    <div className="mt-5">
      <label className="mb-2.5 block text-xs font-bold uppercase tracking-wide text-[#a8a6b7] font-mono">
        CHỌN PHƯƠNG PHÁP BẠN MUỐN LUYỆN:
      </label>
      <div className="grid grid-cols-1 gap-2.5">
        {modes.map((mode) => (
          <label
            key={mode.id}
            className={`relative box-border flex h-[52px] items-center gap-3 rounded-xl border-2 p-3.5 text-left cursor-pointer select-none transition-all ${
              selectedMode === mode.id
                ? 'border-[#9382ff] bg-[#5046e4]/20 font-semibold text-[#f4f0ff] shadow-[0_0_15px_rgba(147,130,255,0.2)]'
                : 'border-[#9382ff]/20 bg-[#10093a]/40 text-[#a8a6b7] hover:border-[#9382ff]/50'
            }`}
          >
            <input
              type="radio"
              name="hearingMode"
              value={mode.id}
              checked={selectedMode === mode.id}
              onChange={() => onSelectMode(mode.id)}
              className="mt-1 text-[#9382ff] focus:ring-[#9382ff] bg-[#10093a]"
            />
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-sm font-bold text-[#f4f0ff] font-display">
                  {mode.title}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#9382ff]/20 text-[#c8bfff] font-mono">
                  {mode.badge}
                </span>
              </div>
            </div>
          </label>
        ))}
      </div>
    </div>

    <div className="mt-6 flex items-center gap-3">
      <button
        type="button"
        onClick={onCancel}
        className="flex-1 rounded-xl border border-[#9382ff]/20 px-4 py-3 text-xs font-bold text-[#a8a6b7] hover:bg-[#10093a] transition-all cursor-pointer"
      >
        Hủy
      </button>
      <button
        type="button"
        onClick={onStart}
        className="flex-1 rounded-xl bg-gradient-to-r from-[#5046e4] to-[#9382ff] px-4 py-3 text-xs font-bold text-white shadow-[0_0_20px_rgba(147,130,255,0.35)] hover:opacity-95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
      >
        <span>Bắt đầu ngay</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  </div>
);
