import React from 'react';
import { Clock, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { ExamAttemptRecord } from '../types';

interface HistoryViewProps {
  historyList: ExamAttemptRecord[];
  onRetryExam: (examId: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  historyList,
  onRetryExam,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#f4f0ff] font-display">
            Lịch Sử Làm Bài (Prüfungshistorie)
          </h2>
          <p className="text-xs sm:text-sm text-[#a8a6b7] mt-1">
            Theo dõi tiến độ, điểm số thực tế và thời gian hoàn thành qua các lần thi thử.
          </p>
        </div>
      </div>

      {historyList.length > 0 ? (
        <div className="space-y-3">
          {historyList.map((record) => (
            <div
              key={record.id}
              className="reflect-panel reflect-panel-hover p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
            >
              <div className="flex items-start sm:items-center gap-3.5">
                <span className="w-10 h-10 rounded-xl bg-[#10093a] border border-[#9382ff]/30 text-[#9382ff] font-mono font-bold flex items-center justify-center shrink-0 text-sm">
                  {record.levelBadge}
                </span>

                <div>
                  <h4 className="text-sm font-bold text-[#f4f0ff] font-display">
                    {record.examTitle}
                  </h4>
                  <div className="flex items-center gap-3 text-xs text-[#918ea0] mt-1 font-mono">
                    <span>📅 {record.date}</span>
                    <span>
                      ⏱️ {Math.floor(record.timeSpentSeconds / 60)} phút{' '}
                      {record.timeSpentSeconds % 60}s
                    </span>
                    <span className="capitalize">
                      {record.mode === 'timed' ? 'Có bấm giờ' : 'Luyện tập'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 border-[#9382ff]/10 pt-3 sm:pt-0">
                <div className="text-right">
                  <div className="flex items-center gap-1.5 justify-end">
                    {record.passed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Đạt ({record.score}/
                        {record.totalQuestions})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-400 bg-rose-500/20 px-2.5 py-0.5 rounded-full border border-rose-500/30">
                        <XCircle className="w-3.5 h-3.5" /> Chưa đạt ({record.score}/
                        {record.totalQuestions})
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-[#918ea0] block mt-0.5">
                    {record.percentage}% chính xác
                  </span>
                </div>

                <button
                  onClick={() => onRetryExam(record.examId)}
                  className="p-2 rounded-lg bg-[#10093a] hover:bg-[#1a0f5a] text-[#9382ff] border border-[#9382ff]/20 text-xs font-bold transition-all cursor-pointer"
                  title="Làm lại đề này"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="reflect-panel rounded-2xl p-10 text-center max-w-xl mx-auto my-8">
          <Clock className="w-12 h-12 text-[#918ea0] mx-auto mb-3 opacity-60" />
          <h3 className="text-base font-bold text-[#f4f0ff] font-display">
            Chưa có lượt thi nào
          </h3>
          <p className="text-xs text-[#a8a6b7] mt-1">
            Hãy bắt đầu một bài thi đọc thử để kiểm tra trình độ và ghi lại kết quả nhé!
          </p>
        </div>
      )}
    </div>
  );
};
