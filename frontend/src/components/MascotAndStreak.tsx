import React, { useState } from 'react';
import { Flame, X } from 'lucide-react';

interface MascotAndStreakProps {
  streakCount: number;
  dailyGoalCount: number | null;
  remainingToday: number | null;
  isOpenFlyout: boolean;
  onToggleFlyout: () => void;
}

export const MascotAndStreak: React.FC<MascotAndStreakProps> = ({
  streakCount,
  dailyGoalCount,
  remainingToday,
  isOpenFlyout,
  onToggleFlyout,
}) => {
  const [showBubble, setShowBubble] = useState(true);
  const hasGoal = dailyGoalCount !== null && remainingToday !== null;
  const completedToday = hasGoal ? Math.max(0, dailyGoalCount - remainingToday) : 0;
  const progress = dailyGoalCount ? Math.min(100, (completedToday / dailyGoalCount) * 100) : 0;

  return (
    <aside className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3" data-purpose="floating-companion">
      {isOpenFlyout && (
        <div className="mb-1 w-72 rounded-2xl border border-[#9382ff]/20 bg-[#060317] p-4 shadow-2xl transition-all">
          <div className="flex items-center justify-between border-b border-[#9382ff]/15 pb-2">
            <div className="flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-[#f59e0b]" />
              <span className="font-display text-xs font-bold text-[#f4f0ff]">
                Chuỗi học tập {streakCount} ngày
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleFlyout}
              aria-label="Đóng thông tin streak"
              className="p-0.5 text-[#918ea0] hover:text-[#f4f0ff]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {hasGoal ? (
            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#a8a6b7]">
                <span>Mục tiêu hôm nay</span>
                <span className="font-bold text-[#9382ff]">
                  {completedToday}/{dailyGoalCount}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full border border-[#9382ff]/10 bg-[#10093a]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#5046e4] to-[#9382ff]"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#918ea0]">
                {remainingToday === 0
                  ? 'Bạn đã hoàn thành mục tiêu hôm nay.'
                  : `Còn ${remainingToday} hoạt động để hoàn thành mục tiêu hôm nay.`}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-[11px] leading-relaxed text-[#918ea0]">
              Chưa có dữ liệu mục tiêu hằng ngày từ backend.
            </p>
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        {showBubble && !isOpenFlyout && (
          <div className="hidden max-w-xs animate-bounce items-center rounded-2xl border border-[#9382ff]/20 bg-[#060317] px-4 py-2.5 text-xs font-medium text-[#f4f0ff] shadow-xl md:flex">
            <span>
              Hãy duy trì thói quen học tập mỗi ngày. Chuỗi hiện tại:{' '}
              <strong className="text-[#9382ff]">{streakCount} ngày</strong>.
            </span>
            <button
              type="button"
              onClick={() => setShowBubble(false)}
              aria-label="Ẩn lời nhắc"
              className="ml-2 text-[#918ea0] hover:text-[#f4f0ff]"
            >
              ×
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleFlyout}
          aria-label="Trợ lý học tập"
          className="group relative rounded-full border border-[#9382ff]/40 bg-gradient-to-tr from-[#5046e4] to-[#9382ff] p-1.5 shadow-[0_0_20px_rgba(147,130,255,0.4)] transition-all hover:scale-105 active:scale-95"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#030014]/60 text-2xl backdrop-blur-xs">
            🐹
          </div>
          {streakCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#9382ff] px-1 text-[11px] font-extrabold text-[#030014] shadow-md ring-2 ring-[#030014]">
              {streakCount}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
};
