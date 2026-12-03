import React, { useState } from 'react';
import { X, ArrowRight, Loader2 } from 'lucide-react';
import { ExamViewModel } from '../types';

interface ExamModalProps {
  exam: ExamViewModel | null;
  onClose: () => void;
  onStartExam: (exam: ExamViewModel, mode: 'timed' | 'practice') => void;
}

export const ExamModal: React.FC<ExamModalProps> = ({
  exam,
  onClose,
  onStartExam,
}) => {
  const [examMode, setExamMode] = useState<'timed' | 'practice'>('timed');
  const [isLoading, setIsLoading] = useState(false);

  if (!exam) return null;

  const handleStart = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      onStartExam(exam, examMode);
    }, 600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030014]/80 backdrop-blur-md transition-opacity duration-200"
      onClick={onClose}
    >
      <div
        className="bg-[#060317] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#9382ff]/20 transform transition-all duration-200 scale-100"
        style={{
          boxShadow:
            'inset 0 0 24px rgba(255, 255, 255, 0.03), 0 20px 50px rgba(0, 0, 0, 0.8)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#9382ff]/15">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#9382ff] animate-pulse"></span>
            <h3 className="text-base font-extrabold text-[#f4f0ff] font-display">
              Chọn chế độ luyện tập
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#918ea0] hover:text-[#f4f0ff] hover:bg-[#10093a] rounded-full transition-colors cursor-pointer"
            type="button"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="mt-4 space-y-4">
          <div className="p-4 rounded-2xl bg-[#10093a]/60 border border-[#9382ff]/20">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2 py-0.5 text-[10px] font-mono font-extrabold rounded-md bg-[#5046e4] text-white uppercase tracking-wider">
                {exam.badge}
              </span>
              <span className="text-[11px] font-bold text-[#9382ff]">
                Mô phỏng đề thi thực tế
              </span>
            </div>
            <h4 className="mt-2 text-sm font-extrabold text-[#f4f0ff] leading-snug font-display">
              {exam.title}
            </h4>
            <p className="text-xs text-[#a8a6b7] mt-1">
              {exam.skill === 'hoeren'
                ? 'Đề thi bao gồm các phần nghe hiểu (Hörverstehen) chuẩn CEFR có audio phát trực tiếp và bấm giờ chính xác theo tiêu chuẩn viện Goethe & telc gGmbH.'
                : 'Đề thi bao gồm các phần đọc hiểu chuẩn CEFR, bấm giờ chính xác theo tiêu chuẩn viện Goethe & telc gGmbH.'}
            </p>
          </div>

          {/* Meta info grid */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#10093a]/40 border border-[#9382ff]/15">
              <span className="text-[#918ea0] block text-[11px] font-mono">
                Thời gian làm bài:
              </span>
              <span className="text-[#f4f0ff] font-bold text-sm mt-0.5 flex items-center gap-1">
                ⏱️ <span>{exam.durationMinutes} phút đếm ngược</span>
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#10093a]/40 border border-[#9382ff]/15">
              <span className="text-[#918ea0] block text-[11px] font-mono">
                Số lượng câu hỏi:
              </span>
              <span className="text-[#f4f0ff] font-bold text-sm mt-0.5 flex items-center gap-1">
                📝 <span>{exam.questionsCount} câu trắc nghiệm</span>
              </span>
            </div>
          </div>

          {/* Exam Mode Selection */}
          <div>
            <label className="block text-xs font-bold text-[#a8a6b7] mb-2 font-mono uppercase tracking-wide">
              Chế độ làm bài:
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label
                onClick={() => setExamMode('timed')}
                className={`relative box-border flex h-10 items-center gap-2 rounded-xl border-2 p-2.5 cursor-pointer select-none transition-all ${
                  examMode === 'timed'
                    ? 'border-[#9382ff] bg-[#5046e4]/20 font-semibold text-[#f4f0ff] shadow-[0_0_12px_rgba(147,130,255,0.2)]'
                    : 'border-[#9382ff]/20 bg-[#10093a]/30 font-medium text-[#a8a6b7] hover:border-[#9382ff]/50'
                }`}
              >
                <input
                  type="radio"
                  name="examMode"
                  value="timed"
                  checked={examMode === 'timed'}
                  onChange={() => setExamMode('timed')}
                  className="text-[#9382ff] focus:ring-[#9382ff] bg-[#10093a]"
                />
                <span>Có bấm giờ</span>
              </label>

              <label
                onClick={() => setExamMode('practice')}
                className={`relative box-border flex h-10 items-center gap-2 rounded-xl border-2 p-2.5 cursor-pointer select-none transition-all ${
                  examMode === 'practice'
                    ? 'border-[#9382ff] bg-[#5046e4]/20 font-semibold text-[#f4f0ff] shadow-[0_0_12px_rgba(147,130,255,0.2)]'
                    : 'border-[#9382ff]/20 bg-[#10093a]/30 font-medium text-[#a8a6b7] hover:border-[#9382ff]/50'
                }`}
              >
                <input
                  type="radio"
                  name="examMode"
                  value="practice"
                  checked={examMode === 'practice'}
                  onChange={() => setExamMode('practice')}
                  className="text-[#9382ff] focus:ring-[#9382ff] bg-[#10093a]"
                />
                <span>Luyện tập tự do</span>
              </label>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-[5px] border border-[#9382ff]/20 hover:bg-[#10093a] text-[#a8a6b7] font-bold text-xs transition-colors cursor-pointer"
            type="button"
          >
            Đóng
          </button>
          <button
            onClick={handleStart}
            disabled={isLoading}
            className="flex-1 py-2.5 px-4 rounded-[5px] bg-gradient-to-r from-[#5046e4] to-[#9382ff] hover:opacity-95 text-white font-bold text-xs transition-all shadow-[0_0_20px_rgba(147,130,255,0.3)] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-75"
            type="button"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang tải đề thi...</span>
              </>
            ) : (
              <>
                <span>Bắt đầu ngay</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
