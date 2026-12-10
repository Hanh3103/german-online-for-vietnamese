import React from 'react';
import { Bookmark, Clock, FileText, ChevronRight } from 'lucide-react';
import { ExamViewModel } from '../types';

interface ExamCardProps {
  exam: ExamViewModel;
  onToggleBookmark: (examId: string) => void;
  onOpenExamModal: (exam: ExamViewModel) => void;
}

export const ExamCard: React.FC<ExamCardProps> = ({
  exam,
  onToggleBookmark,
  onOpenExamModal,
}) => {
  const theme = exam.theme ?? exam.provider ?? 'goethe';

  const getBadgeClass = () => {
    switch (theme) {
      case 'telc':
        return 'cosmic-badge-telc';
      case 'oesd':
        return 'cosmic-badge-oesd';
      case 'goethe':
      default:
        return 'cosmic-badge-goethe';
    }
  };

  const themeDisplayName = () => {
    switch (theme) {
      case 'telc':
        return 'TELC';
      case 'oesd':
        return 'ÖSD';
      case 'testdaf':
        return 'TESTDAF';
      case 'goethe':
      default:
        return 'GOETHE';
    }
  };

  return (
    <article
      className="exam-card group flex flex-col md:flex-row reflect-panel reflect-panel-hover rounded-2xl transition-all duration-300 overflow-hidden"
      data-badge={exam.badge}
      data-level={`${theme}-${exam.level}`}
      data-theme={theme}
      data-time={exam.durationMinutes}
      data-status={exam.status}
      data-title={exam.title}
    >
      {/* Left Badge Section */}
      <div
        className={`relative p-5 ${getBadgeClass()} text-[#f4f0ff] overflow-hidden flex flex-col justify-between shrink-0 md:w-56 min-h-[160px] md:min-h-full`}
      >
        <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full border border-[#9382ff]/10 pointer-events-none"></div>

        <div className="relative z-10 flex items-center justify-between">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark(exam.id);
            }}
            className={`p-1.5 rounded-full transition-all backdrop-blur-xs ring-1 cursor-pointer ${
              exam.saved
                ? 'bg-[#5046e4]/40 text-[#9382ff] ring-[#9382ff]/40'
                : 'bg-[#060317]/60 text-[#918ea0] ring-[#9382ff]/20 hover:text-[#f4f0ff]'
            }`}
            title={exam.saved ? 'Bấm để bỏ lưu đề' : 'Bấm để lưu đề thi'}
            type="button"
          >
            <Bookmark
              className="w-3.5 h-3.5"
              fill={exam.saved ? 'currentColor' : 'none'}
              strokeWidth={1.5}
            />
          </button>
          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-extrabold uppercase bg-[#060317]/80 text-[#9382ff] border border-[#9382ff]/30 tracking-wide">
            {exam.badge}
          </span>
        </div>

        <div className="relative z-10 text-center my-3">
          <h3 className="text-2xl font-black tracking-wider uppercase text-[#f4f0ff] drop-shadow font-display">
            {themeDisplayName()}
          </h3>
          <p className="text-[11px] font-mono font-semibold tracking-widest uppercase mt-0.5 text-[#9382ff]">
            ZERTIFIKAT {exam.badge}
          </p>
        </div>

        <div className="relative z-10 text-center">
          <span className="text-[10px] font-mono font-bold tracking-widest uppercase text-[#918ea0]">
            MODUL {(exam.skill ?? 'lesen').toUpperCase()}
          </span>
        </div>
      </div>

      {/* Right Details Section */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 flex-wrap">
              {exam.status === 'in-progress' ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9382ff] bg-[#5046e4]/20 px-2.5 py-0.5 rounded-full border border-[#9382ff]/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9382ff] animate-pulse"></span>
                  Đang làm: {exam.answeredQuestions ?? 0}/{exam.totalQuestions ?? exam.questionsCount ?? 0} (
                  {exam.progressPercentage ?? 0}%)
                </span>
              ) : exam.status === 'completed' ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-400 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  Đã hoàn thành ({exam.scoreAchieved ?? 0}/{exam.totalQuestions ?? exam.questionsCount ?? 0})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#a8a6b7] bg-[#10093a] px-2.5 py-0.5 rounded-full border border-[#9382ff]/15">
                  Chưa làm
                </span>
              )}

              {exam.saved && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#a8a6b7] bg-[#10093a] px-2.5 py-0.5 rounded-full border border-[#9382ff]/15">
                  <Bookmark className="w-3 h-3 text-[#9382ff] fill-current" />
                  Đã lưu {exam.savedDate ? `ngày ${exam.savedDate}` : ''}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono text-[#918ea0]">
              {exam.lastMode && (
                <span className="rounded-full border border-[#9382ff]/15 bg-[#10093a] px-2 py-0.5 text-[#a8a6b7]">
                  {exam.lastMode === 'timed' ? 'Có bấm giờ' : 'Luyện tập tự do'}
                </span>
              )}
              <span>{exam.targetScoreText}</span>
            </div>
          </div>

          <h4
            onClick={() => onOpenExamModal(exam)}
            className="card-title font-bold text-[#f4f0ff] text-lg group-hover:text-[#9382ff] transition-colors leading-snug font-display cursor-pointer"
          >
            {exam.title}
          </h4>



          {/* Cosmic Lavender Progress Bar if in progress */}
          {exam.status === 'in-progress' && (
            <div className="mt-3 w-full bg-[#10093a] h-1.5 rounded-full overflow-hidden max-w-md border border-[#9382ff]/10">
              <div
                className="bg-gradient-to-r from-[#5046e4] to-[#9382ff] h-full rounded-full transition-all duration-700 shadow-[0_0_8px_rgba(147,130,255,0.5)]"
                style={{ width: `${exam.progressPercentage ?? 0}%` }}
              ></div>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[#9382ff]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#918ea0] font-medium">
          <div className="flex items-center gap-4 text-[#a8a6b7]">
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#9382ff]" />
              <span>{exam.durationMinutes} phút</span>
            </div>
            <div className="flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#9382ff]" />
              <span>{exam.questionsCount} câu hỏi</span>
            </div>
          </div>

          {/* Action Button: 5px radius strictly matching design */}
          <button
            onClick={() => onOpenExamModal(exam)}
            className="sm:w-auto px-5 py-2.5 rounded-[5px] bg-[#5046e4] hover:bg-[#5f55ed] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-[0_0_15px_rgba(80,70,228,0.4)] active:scale-[0.98] cursor-pointer"
            type="button"
          >
            <span>
              {exam.status === 'in-progress' ? 'Tiếp tục làm bài' : 'Bắt đầu làm bài'}
            </span>
            <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>
    </article>
  );
};
