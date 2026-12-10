import React from 'react';
import {
  BookOpen,
  Headphones,
  PenTool,
  Mic,
  FileText,
  Bookmark,
  Sparkles,
  Clock,
  User,
  ChevronLeft,
} from 'lucide-react';
import { NavSection } from '../types';

interface LeftSidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  savedCount: number;
  vocabCount: number;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  activeNav,
  onSelectNav,
  savedCount,
  vocabCount,
}) => {
  return (
    <aside
      className={`fixed top-0 bottom-0 left-0 z-40 bg-[#060317] border-r border-[#9382ff]/15 flex flex-col justify-between transition-all duration-300 ease-in-out select-none ${
        isCollapsed
          ? 'w-[3.5rem] sm:w-[4.75rem]'
          : 'w-[3.5rem] sm:w-[4.75rem] lg:w-[14.5rem]'
      }`}
      style={{ boxShadow: 'inset 0 0 24px rgba(255, 255, 255, 0.02)' }}
    >
      {/* Top brand header */}
      <div className="p-2 sm:p-3 border-b border-[#9382ff]/10 flex items-center justify-between">
        {!isCollapsed && (
          <button
            onClick={() => onSelectNav('lesen')}
            className="hidden lg:flex items-center gap-2 pl-1 select-none text-left cursor-pointer group"
          >
            <span className="text-sm font-extrabold tracking-tight text-[#f4f0ff] font-display">
              tiengduc<span className="text-[#9382ff]">.online</span>
            </span>
          </button>
        )}

        <button
          onClick={() => onSelectNav('lesen')}
          aria-label="tiengduc.online"
          className="lg:hidden w-8 h-8 mx-auto rounded-lg bg-gradient-to-tr from-[#5046e4] to-[#9382ff] text-white font-extrabold text-xs flex items-center justify-center shadow-sm ring-1 ring-[#9382ff]/40"
          type="button"
        >
          t
        </button>

        <button
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          className={`hidden lg:flex w-8 h-8 rounded-lg items-center justify-center text-[#918ea0] hover:text-[#f4f0ff] bg-[#10093a]/70 hover:bg-[#170e4d] border border-[#9382ff]/20 transition-all duration-200 cursor-pointer ${
            isCollapsed ? 'mx-auto' : 'ml-auto'
          }`}
          type="button"
        >
          <ChevronLeft
            className={`w-4 h-4 transition-transform duration-300 ${
              isCollapsed ? 'rotate-180' : ''
            }`}
            strokeWidth={2.2}
          />
        </button>
      </div>

      {/* Navigation items area */}
      <div className="flex-1 overflow-y-auto px-1.5 py-3 space-y-4 sm:px-2.5 sm:py-4 sm:space-y-5 no-scrollbar">
        {/* KỸ NĂNG THI */}
        <div>
          {!isCollapsed && (
            <div className="px-2.5 mb-2 text-[10px] font-mono font-medium tracking-wider uppercase text-[#918ea0]/70">
              KỸ NĂNG THI
            </div>
          )}
          <nav className="space-y-1.5">
            {/* Đọc (LESEN) */}
            <button
              onClick={() => onSelectNav('lesen')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'lesen'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <BookOpen
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'lesen' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex flex-col text-left leading-tight">
                  <span
                    className={`text-xs ${
                      activeNav === 'lesen'
                        ? 'font-bold text-[#f4f0ff]'
                        : 'font-semibold text-[#a8a6b7]'
                    }`}
                  >
                    Đọc
                  </span>
                  <span
                    className={`text-[10px] font-mono uppercase tracking-wide ${
                      activeNav === 'lesen' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                    }`}
                  >
                    LESEN
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Luyện đọc (Lesen)
                </span>
              )}
            </button>

            {/* Nghe (HÖREN) */}
            <button
              onClick={() => onSelectNav('hoeren')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'hoeren'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <Headphones
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'hoeren' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex flex-col text-left leading-tight">
                  <span className={`text-xs ${activeNav === 'hoeren' ? 'font-bold text-[#f4f0ff]' : 'font-semibold text-[#a8a6b7]'}`}>Nghe</span>
                  <span className={`text-[10px] font-mono uppercase tracking-wide ${activeNav === 'hoeren' ? 'text-[#9382ff]' : 'text-[#918ea0]'}`}>
                    HÖREN
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Luyện nghe (Hören)
                </span>
              )}
            </button>

            {/* Viết (SCHREIBEN) */}
            <button
              onClick={() => onSelectNav('schreiben')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'schreiben'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <PenTool
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'schreiben' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex flex-col text-left leading-tight">
                  <span className={`text-xs ${activeNav === 'schreiben' ? 'font-bold text-[#f4f0ff]' : 'font-semibold text-[#a8a6b7]'}`}>Viết</span>
                  <span className={`text-[10px] font-mono uppercase tracking-wide ${activeNav === 'schreiben' ? 'text-[#9382ff]' : 'text-[#918ea0]'}`}>
                    SCHREIBEN
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Luyện viết (Schreiben)
                </span>
              )}
            </button>

            {/* Nói (SPRECHEN) */}
            <button
              onClick={() => onSelectNav('sprechen')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'sprechen'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <Mic
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'sprechen' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex flex-col text-left leading-tight">
                  <span className={`text-xs ${activeNav === 'sprechen' ? 'font-bold text-[#f4f0ff]' : 'font-semibold text-[#a8a6b7]'}`}>Nói</span>
                  <span className={`text-[10px] font-mono uppercase tracking-wide ${activeNav === 'sprechen' ? 'text-[#9382ff]' : 'text-[#918ea0]'}`}>
                    SPRECHEN
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Luyện nói (Sprechen)
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* HỌC TẬP & CÔNG CỤ */}
        <div>
          {!isCollapsed && (
            <div className="px-2.5 mb-2 text-[10px] font-mono font-medium tracking-wider uppercase text-[#918ea0]/70">
              HỌC TẬP &amp; CÔNG CỤ
            </div>
          )}
          <nav className="space-y-1.5">
            {/* Ngữ pháp */}
            <button
              onClick={() => onSelectNav('grammatik')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'grammatik'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <FileText
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'grammatik' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex flex-col text-left leading-tight">
                  <span className={`text-xs ${activeNav === 'grammatik' ? 'font-bold text-[#f4f0ff]' : 'font-semibold text-[#a8a6b7]'}`}>Ngữ pháp</span>
                  <span className={`text-[10px] font-mono uppercase tracking-wide ${activeNav === 'grammatik' ? 'text-[#9382ff]' : 'text-[#918ea0]'}`}>
                    GRAMMATIK
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Ngữ pháp (Grammatik)
                </span>
              )}
            </button>

            {/* Sổ từ vựng */}
            <button
              onClick={() => onSelectNav('wortschatz')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'wortschatz'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <BookOpen
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'wortschatz' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex items-center justify-between w-full leading-tight">
                  <div className="flex flex-col text-left">
                    <span className={`text-xs ${activeNav === 'wortschatz' ? 'font-bold text-[#f4f0ff]' : 'font-semibold text-[#a8a6b7]'}`}>Sổ từ vựng</span>
                    <span className={`text-[10px] font-mono uppercase tracking-wide ${activeNav === 'wortschatz' ? 'text-[#9382ff]' : 'text-[#918ea0]'}`}>
                      WORTSCHATZ
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#5046e4]/30 text-[#9382ff] border border-[#9382ff]/30">
                    {vocabCount}
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Sổ từ vựng ({vocabCount} từ)
                </span>
              )}
            </button>

            {/* Mẹo làm bài thi */}
            <button
              onClick={() => onSelectNav('tipps')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'tipps'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <Sparkles
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'tipps' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex flex-col text-left leading-tight">
                  <span className={`text-xs ${activeNav === 'tipps' ? 'font-bold text-[#f4f0ff]' : 'font-semibold text-[#a8a6b7]'}`}>Mẹo làm bài thi</span>
                  <span className={`text-[10px] font-mono uppercase tracking-wide ${activeNav === 'tipps' ? 'text-[#9382ff]' : 'text-[#918ea0]'}`}>
                    TIPPS &amp; TRICKS
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Mẹo làm bài thi
                </span>
              )}
            </button>

            {/* Bộ đề đã lưu */}
            <button
              onClick={() => onSelectNav('gespeichert')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'gespeichert'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <Bookmark
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'gespeichert'
                    ? 'text-[#9382ff] fill-current'
                    : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex items-center justify-between w-full leading-tight">
                  <div className="flex flex-col text-left">
                    <span className={`text-xs ${activeNav === 'gespeichert' ? 'font-bold text-[#f4f0ff]' : 'font-semibold text-[#a8a6b7]'}`}>Bộ đề đã lưu</span>
                    <span className={`text-[10px] font-mono uppercase tracking-wide ${activeNav === 'gespeichert' ? 'text-[#9382ff]' : 'text-[#918ea0]'}`}>
                      GESPEICHERT
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#9382ff]/20 text-[#f4f0ff] border border-[#9382ff]/30">
                    {savedCount}
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Bộ đề đã lưu ({savedCount} đề)
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* TÀI KHOẢN */}
        <div>
          {!isCollapsed && (
            <div className="px-2.5 mb-2 text-[10px] font-mono font-medium tracking-wider uppercase text-[#918ea0]/70">
              TÀI KHOẢN
            </div>
          )}
          <nav className="space-y-1.5">
            {/* Lịch sử làm bài */}
            <button
              onClick={() => onSelectNav('historie')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'historie'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <Clock
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'historie' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex flex-col text-left leading-tight">
                  <span className={`text-xs ${activeNav === 'historie' ? 'font-bold text-[#f4f0ff]' : 'font-semibold text-[#a8a6b7]'}`}>Lịch sử làm bài</span>
                  <span className={`text-[10px] font-mono uppercase tracking-wide ${activeNav === 'historie' ? 'text-[#9382ff]' : 'text-[#918ea0]'}`}>
                    HISTORIE
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Lịch sử làm bài
                </span>
              )}
            </button>

            {/* Hồ sơ cá nhân */}
            <button
              onClick={() => onSelectNav('profil')}
              className={`w-full group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold transition-all duration-200 cursor-pointer text-left ${
                isCollapsed ? 'justify-center px-0' : ''
              } ${
                activeNav === 'profil'
                  ? 'text-[#f4f0ff] bg-[#5046e4]/20 border border-[#9382ff]/40 shadow-[0_0_15px_rgba(147,130,255,0.15)]'
                  : 'text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#10093a]/50 border border-transparent'
              }`}
            >
              <User
                className={`w-5 h-5 shrink-0 transition-colors ${
                  activeNav === 'profil' ? 'text-[#9382ff]' : 'text-[#918ea0]'
                }`}
              />
              {!isCollapsed && (
                <div className="flex flex-col text-left leading-tight">
                  <span className={`text-xs ${activeNav === 'profil' ? 'font-bold text-[#f4f0ff]' : 'font-semibold text-[#a8a6b7]'}`}>Hồ sơ cá nhân</span>
                  <span className={`text-[10px] font-mono uppercase tracking-wide ${activeNav === 'profil' ? 'text-[#9382ff]' : 'text-[#918ea0]'}`}>
                    MEIN PROFIL
                  </span>
                </div>
              )}
              {isCollapsed && (
                <span className="pointer-events-none fixed left-[4rem] sm:left-[5.25rem] z-50 bg-[#10093a] text-[#f4f0ff] text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#9382ff]/30 shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                  Hồ sơ cá nhân
                </span>
              )}
            </button>
          </nav>
        </div>
      </div>

    </aside>
  );
};
