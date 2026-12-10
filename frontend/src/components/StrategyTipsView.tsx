import React from 'react';
import { CheckCircle2, Clock, Lightbulb, RotateCcw } from 'lucide-react';
import type { TipDoc, UserContentStateView } from '@tiengduc/api-contracts';
import type { ExamSkill } from '../types';

type CatalogTip = TipDoc & { user: UserContentStateView | null };

const SKILL_ORDER: ExamSkill[] = ['lesen', 'hoeren', 'schreiben', 'sprechen'];

const skillLabels: Record<ExamSkill, string> = {
  lesen: 'Lesen',
  hoeren: 'Hören',
  schreiben: 'Schreiben',
  sprechen: 'Sprechen',
};

interface StrategyTipsViewProps {
  tips: CatalogTip[];
  loading?: boolean;
  error?: string | null;
  title?: string;
  subtitle?: string;
  /** Show the skill name on each card and group the list by skill. */
  showSkill?: boolean;
  onOpenTip: (tip: CatalogTip) => void;
  onRetry?: () => void;
}

function TipCard({
  tip,
  showSkill,
  onOpenTip,
}: {
  tip: CatalogTip;
  showSkill: boolean;
  onOpenTip: (tip: CatalogTip) => void;
}) {
  const skill = tip.skill ? skillLabels[tip.skill] : 'Chung';
  const isRead = tip.user?.status === 'completed';

  return (
    <article className="reflect-panel flex h-full flex-col rounded-2xl border border-[#9382ff]/20 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[#5046e4]/30 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wide text-[#c8bfff]">
          {tip.level.toUpperCase()}
        </span>
        <span className="rounded-full border border-[#9382ff]/20 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wide text-[#a8a6b7]">
          {showSkill ? skill : 'Mẹo'}
        </span>
        {isRead ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
            <CheckCircle2 className="h-3 w-3" />
            Đã xem
          </span>
        ) : null}
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-[#918ea0]">
          <Clock className="h-3.5 w-3.5 text-[#9382ff]" />
          {tip.estimatedMinutes} phút
        </span>
      </div>

      <h3 className="mt-4 text-base font-bold leading-snug text-[#f4f0ff]">
        {tip.title}
      </h3>

      <div className="mt-auto flex items-center justify-between border-t border-[#9382ff]/10 pt-4">
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${isRead ? 'text-emerald-300' : 'text-[#9382ff]'}`}>
          <Lightbulb className="h-3.5 w-3.5" />
          {isRead ? 'Bạn đã xem mẹo này' : 'Mẹo & chiến thuật'}
        </span>
        <button
          type="button"
          onClick={() => onOpenTip(tip)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-opacity hover:opacity-95 ${isRead ? 'border border-[#9382ff]/30 bg-transparent text-[#c8bfff]' : 'bg-gradient-to-r from-[#5046e4] to-[#9382ff] text-white'}`}
        >
          {isRead ? 'Đọc lại' : 'Xem mẹo'}
        </button>
      </div>
    </article>
  );
}

export const StrategyTipsView: React.FC<StrategyTipsViewProps> = ({
  tips,
  loading = false,
  error = null,
  title,
  subtitle,
  showSkill = false,
  onOpenTip,
  onRetry,
}) => {
  if (loading) {
    return (
      <div className="reflect-panel mx-auto max-w-xl rounded-2xl p-10 text-center text-sm text-[#a8a6b7]">
        Đang tải mẹo làm bài…
      </div>
    );
  }

  if (error) {
    return (
      <div className="reflect-panel mx-auto max-w-xl rounded-2xl p-10 text-center">
        <h2 className="font-bold text-[#f4f0ff]">Không tải được nội dung</h2>
        <p className="mt-2 text-sm text-[#a8a6b7]">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#5046e4] px-4 py-2 text-xs font-bold text-white hover:bg-[#5f55ed]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        )}
      </div>
    );
  }

  if (!tips.length) {
    return (
      <div className="reflect-panel mx-auto max-w-md rounded-2xl p-10 text-center">
        <Lightbulb className="mx-auto mb-3 h-10 w-10 text-[#9382ff] opacity-60" />
        <h2 className="font-bold text-[#f4f0ff]">Chưa có mẹo làm bài</h2>
        <p className="mt-1 text-xs text-[#a8a6b7]">
          Các mẹo và chiến thuật ghi điểm sẽ hiển thị tại đây khi được xuất bản.
        </p>
      </div>
    );
  }

  const groups = showSkill
    ? SKILL_ORDER.map((skill) => ({
        skill,
        tips: tips
          .filter((tip) => tip.skill === skill)
          .sort((a, b) => a.title.localeCompare(b.title)),
      })).filter((group) => group.tips.length > 0)
    : [{ skill: null as ExamSkill | null, tips }];

  return (
    <section className="space-y-7">
      {title && (
        <header className="mx-auto max-w-3xl text-center">
          <h1 className="cosmic-text-gradient font-display text-3xl font-black sm:text-5xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-3 text-xs leading-relaxed text-[#a8a6b7] sm:text-sm">
              {subtitle}
            </p>
          )}
        </header>
      )}

      {groups.map((group) => (
        <div key={group.skill ?? 'all'} className="space-y-4">
          {group.skill && (
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#c8bfff]">
                {skillLabels[group.skill]}
              </h2>
              <span className="text-[11px] text-[#918ea0]">
                {group.tips.length} mẹo
              </span>
              <div className="h-px flex-1 bg-[#9382ff]/15" />
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {group.tips.map((tip) => (
              <TipCard
                key={tip.id}
                tip={tip}
                showSkill={showSkill}
                onOpenTip={onOpenTip}
              />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
};
