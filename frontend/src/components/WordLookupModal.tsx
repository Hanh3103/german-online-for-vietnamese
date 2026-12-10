import React, { useState, useEffect, useRef } from 'react';
import { Volume2, Bookmark, Check, X, Edit3 } from 'lucide-react';
import { VocabItem } from '../types';

export interface WordLookupData {
  word: string;
  article?: 'der' | 'die' | 'das' | '';
  grammarNote?: string; // e.g. "(f, -en)", "(n, -e)", "(m, -¨e)"
  level?: 'A1' | 'A2' | 'B1' | 'B2';
  meaningVi: string;
  examNote?: string; // e.g. "klare Orientierung = định hướng rõ ràng (đối chiếu câu 1)"
  exampleDe?: string;
  exampleVi?: string;
}

export interface AnchorPosition {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
  right: number;
}

interface WordLookupModalProps {
  data: WordLookupData | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveToVocab: (vocab: Omit<VocabItem, 'id'>) => void;
  isAlreadySaved?: boolean;
  onApplyHighlight?: (color: string) => void;
  onRemoveHighlight?: () => void;
  isHighlighted?: boolean;
  currentColor?: string;
  anchorRect?: AnchorPosition | null;
  canSave?: boolean;
}

export const WordLookupModal: React.FC<WordLookupModalProps> = ({
  data,
  isOpen,
  onClose,
  onSaveToVocab,
  isAlreadySaved = false,
  onApplyHighlight,
  onRemoveHighlight,
  isHighlighted = false,
  currentColor = '#9382ff',
  anchorRect,
  canSave = true,
}) => {
  const [selectedHighlightColor, setSelectedHighlightColor] = useState(currentColor);
  const [saved, setSaved] = useState(isAlreadySaved);
  const [customMeaning, setCustomMeaning] = useState('');
  const [customExamNote, setCustomExamNote] = useState('');
  const [isEditingNote, setIsEditingNote] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (data) {
      setSaved(isAlreadySaved);
      setCustomMeaning(data.meaningVi || '');
      setCustomExamNote(data.examNote || '');
      setIsEditingNote(false);
    }
  }, [data, isAlreadySaved]);

  if (!isOpen || !data) return null;

  const highlightColors = [
    { id: 'yellow', hex: '#f59e0b', label: 'Vàng' },
    { id: 'green', hex: '#10b981', label: 'Xanh lá' },
    { id: 'lavender', hex: '#9382ff', label: 'Tím lavender' },
    { id: 'orange', hex: '#f97316', label: 'Cam' },
  ];

  const handleColorClick = (hex: string) => {
    setSelectedHighlightColor(hex);
    if (onApplyHighlight) {
      onApplyHighlight(hex);
    }
  };

  const handlePlayAudio = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(data.word);
      utterance.lang = 'de-DE';
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleSave = () => {
    onSaveToVocab({
      word: data.word,
      article: data.article || '',
      plural: data.grammarNote ? data.grammarNote.replace(/[()]/g, '') : '',
      meaningVi: customMeaning || data.meaningVi,
      exampleDe: customExamNote ? customExamNote.split('=')[0]?.trim() || data.word : data.word,
      exampleVi: customExamNote ? customExamNote.split('=')[1]?.trim() || customMeaning : customMeaning,
      level: data.level || 'B1',
      topic: 'Bài thi đọc (Lesen)',
      bookmarked: true,
    });
    setSaved(true);
  };

  // Popover calculation
  const POPOVER_WIDTH = 356;
  const ESTIMATED_HEIGHT = 285;

  let placement: 'top' | 'bottom' = 'top';
  let popoverTop = 100;
  let popoverLeft = 100;
  let arrowLeft = 40;

  if (anchorRect) {
    const anchorCenterX = anchorRect.left + anchorRect.width / 2;
    const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;

    // Calculate horizontal position clamped within screen
    popoverLeft = Math.max(16, Math.min(windowWidth - POPOVER_WIDTH - 16, anchorCenterX - POPOVER_WIDTH / 2));
    arrowLeft = Math.min(Math.max(anchorCenterX - popoverLeft - 7, 24), POPOVER_WIDTH - 32);

    // Vertical placement: place above if there's enough space, otherwise place below
    if (anchorRect.top > ESTIMATED_HEIGHT + 24) {
      placement = 'top';
      popoverTop = anchorRect.top - ESTIMATED_HEIGHT - 12;
    } else {
      placement = 'bottom';
      popoverTop = anchorRect.bottom + 12;
    }
  } else {
    // Default fallback center
    popoverTop = 160;
    popoverLeft = typeof window !== 'undefined' ? (window.innerWidth - POPOVER_WIDTH) / 2 : 200;
  }

  return (
    <>
      {/* Invisible backdrop to capture outside clicks and close popover cleanly */}
      <div
        className="fixed inset-0 z-50 bg-black/15 transition-opacity"
        onClick={onClose}
      />

      {/* Floating Popover Container */}
      <div
        ref={popoverRef}
        style={{
          top: `${Math.max(16, popoverTop)}px`,
          left: `${popoverLeft}px`,
          width: `${POPOVER_WIDTH}px`,
          boxShadow:
            'inset 0 0 24px rgba(147, 130, 255, 0.08), 0 20px 50px rgba(0, 0, 0, 0.85), 0 0 20px rgba(80, 70, 228, 0.25)',
        }}
        className="fixed z-50 bg-[#0b0622] rounded-2xl p-4 sm:p-5 shadow-2xl border border-[#9382ff]/35 text-[#a8a6b7] transition-all duration-200 select-none animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Caret / Pointer Arrow */}
        {anchorRect && placement === 'top' && (
          <div
            className="absolute -bottom-2 w-3.5 h-3.5 bg-[#0b0622] border-r border-b border-[#9382ff]/35 rotate-45"
            style={{ left: `${arrowLeft}px` }}
          />
        )}
        {anchorRect && placement === 'bottom' && (
          <div
            className="absolute -top-2 w-3.5 h-3.5 bg-[#0b0622] border-l border-t border-[#9382ff]/35 rotate-45"
            style={{ left: `${arrowLeft}px` }}
          />
        )}

        {/* Top Header: HIGHLIGHT & Color Circles & Close Button */}
        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#9382ff]/15">
          <div className="flex items-center gap-2.5">
            <span className="text-[10px] font-mono font-bold tracking-widest uppercase text-[#918ea0]">
              GẠCH CHÂN:
            </span>
            <div className="flex items-center gap-2">
              {highlightColors.map((color) => {
                const isActive = selectedHighlightColor === color.hex;
                return (
                  <button
                    key={color.id}
                    onClick={() => handleColorClick(color.hex)}
                    className={`w-3.5 h-3.5 rounded-full transition-all cursor-pointer relative ${
                      isActive
                        ? 'ring-2 ring-offset-2 ring-offset-[#0b0622] ring-[#9382ff] scale-110'
                        : 'hover:scale-110 opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: color.hex }}
                    title={`Gạch chân màu ${color.label}`}
                    type="button"
                  />
                );
              })}
              {isHighlighted && onRemoveHighlight && (
                <button
                  type="button"
                  onClick={onRemoveHighlight}
                  className="text-[10px] text-rose-400 hover:text-rose-300 font-mono ml-1.5 transition-colors cursor-pointer"
                  title="Xóa gạch chân cho đoạn này"
                >
                  Bỏ gạch chân
                </button>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 text-[#918ea0] hover:text-[#f4f0ff] hover:bg-[#10093a] rounded-lg transition-colors cursor-pointer"
            type="button"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Word Info Box */}
        <div className="p-3.5 rounded-xl bg-[#10093a]/75 border border-[#9382ff]/20 mb-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-[#f4f0ff] font-display">
                {data.word}
              </h3>
              {data.grammarNote && (
                <span className="text-xs text-[#918ea0] italic font-sans">
                  {data.grammarNote}
                </span>
              )}
              <button
                onClick={handlePlayAudio}
                className="text-[#9382ff] hover:text-[#f4f0ff] p-0.5 rounded hover:bg-[#5046e4]/20 transition-all cursor-pointer"
                title="Nghe phát âm tiếng Đức"
                type="button"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold bg-[#5046e4]/40 text-[#9382ff] border border-[#9382ff]/30 uppercase shrink-0">
              {data.level || 'B1'}
            </span>
          </div>

          <p className="text-xs sm:text-sm font-semibold text-[#f4f0ff] leading-snug">
            {customMeaning || data.meaningVi}
          </p>
        </div>

        {/* Exam Notes Section */}
        <div className="mb-3.5 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#f4f0ff] font-semibold">
            <span className="flex items-center gap-1.5 text-xs text-[#e3e0f3]">
              📝 Ghi chú trong bài thi:
            </span>
            <button
              onClick={() => setIsEditingNote(!isEditingNote)}
              className="text-[10px] text-[#9382ff] hover:text-[#f4f0ff] flex items-center gap-1 font-normal cursor-pointer"
              type="button"
            >
              <Edit3 className="w-3 h-3" />
              {isEditingNote ? 'Xong' : 'Sửa'}
            </button>
          </div>

          <div className="p-2.5 rounded-xl bg-[#10093a]/45 border border-[#9382ff]/15 text-xs text-[#a8a6b7] leading-relaxed">
            {isEditingNote ? (
              <textarea
                value={customExamNote}
                onChange={(e) => setCustomExamNote(e.target.value)}
                placeholder="Nhập ghi chú hoặc ngữ cảnh bài thi..."
                rows={2}
                className="w-full bg-[#060317] p-2 rounded-lg border border-[#9382ff]/30 text-xs text-[#f4f0ff] focus:outline-none focus:border-[#9382ff]"
              />
            ) : (
              <p className="leading-relaxed">
                {customExamNote ? (
                  <>
                    <strong className="text-[#f4f0ff] italic">
                      {customExamNote.split('=')[0]?.trim()}
                    </strong>
                    {customExamNote.includes('=') && (
                      <span> = {customExamNote.split('=').slice(1).join('=')}</span>
                    )}
                  </>
                ) : (
                  <span className="text-[#918ea0] italic">
                    Chưa có ghi chú đặc biệt cho từ này.
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-[5px] bg-[#10093a] hover:bg-[#180e55] text-xs font-bold text-[#a8a6b7] hover:text-[#f4f0ff] border border-[#9382ff]/20 transition-all cursor-pointer"
            type="button"
          >
            Đóng
          </button>

          <button
            onClick={handleSave}
            disabled={saved || !canSave}
            className={`flex-1 py-2 px-3 rounded-[5px] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg ${
              saved
                ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 cursor-default'
                : !canSave
                  ? 'bg-[#2a2550] text-[#918ea0] border border-[#9382ff]/15 cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#5046e4] to-[#9382ff] hover:opacity-95 text-white shadow-[0_0_15px_rgba(147,130,255,0.4)]'
            }`}
            type="button"
            title={!canSave ? 'Chỉ tra nghĩa ở chế độ Luyện tập tự do' : undefined}
          >
            {saved ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Đã lưu vào Sổ từ vựng</span>
              </>
            ) : (
              <>
                <Bookmark className="w-3.5 h-3.5" />
                <span>Lưu vào Sổ từ vựng</span>
              </>
            )}
          </button>
        </div>
      </div>
    </>
  );
};
