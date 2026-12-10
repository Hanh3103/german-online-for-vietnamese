import React from 'react';
import { Flame } from 'lucide-react';

interface TopBarProps {
  streakCount: number;
  onOpenStreak: () => void;
  onSelectNav: (nav: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  streakCount,
  onOpenStreak,
  onSelectNav,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-[#060317]/85 backdrop-blur-md border-b border-[#9382ff]/15 shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-4">
          {/* Left: Logo */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => onSelectNav('lesen')}
              className="flex items-center gap-3 group select-none text-left cursor-pointer min-w-0"
            >
              <div className="flex items-center gap-1.5 leading-none min-w-0">
                <span className="text-[13px] sm:text-base font-extrabold tracking-tight text-[#f4f0ff] font-display truncate">
                  tiengduc<span className="text-[#9382ff]">.online</span>
                </span>
              </div>
            </button>
          </div>

          {/* Right: Gamification stats & User Profile */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Streak pill */}
            <button
              onClick={onOpenStreak}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full bg-[#10093a]/70 border border-[#9382ff]/20 text-[#f59e0b] hover:border-[#9382ff]/40 transition-colors cursor-pointer shadow-sm active:scale-95"
              title="Streak 7 ngày liên tiếp! Bấm để xem thử thách"
              type="button"
            >
              <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current text-[#f59e0b] animate-pulse" />
              <span className="text-[11px] sm:text-xs font-bold text-[#f59e0b]">{streakCount}</span>
            </button>

            {/* User Profile Brief */}
            <button
              onClick={() => onSelectNav('profil')}
              className="flex items-center gap-2 pl-2 border-l border-[#9382ff]/15 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-tr from-[#5046e4] to-[#9382ff] text-white font-bold flex items-center justify-center text-[11px] sm:text-xs shadow-sm ring-1 ring-[#9382ff]/50">
                H
              </div>
              <div className="hidden lg:flex flex-col text-left">
                <span className="text-xs font-bold text-[#f4f0ff] leading-tight">Học viên</span>
                <span className="text-[10px] text-[#918ea0] font-medium">Hồ sơ học tập</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
