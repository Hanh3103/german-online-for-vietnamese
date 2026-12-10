import type { AdminCatalogItem, AdminKind } from './types';

interface ContentListProps {
  items: AdminCatalogItem[];
  loading: boolean;
  onToggle: (kind: AdminKind, contentId: string, isPublished: boolean) => void;
  onEdit: (kind: AdminKind, contentId: string) => void;
  onDelete: (kind: AdminKind, contentId: string) => void;
  onRefresh: () => void;
}

function PublishButton({
  published,
  onClick,
}: {
  published: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
        published
          ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
          : 'border border-[#9382ff]/25 bg-[#10093a] text-[#a8a6b7] hover:text-[#f4f0ff]'
      }`}
    >
      {published ? 'Đã xuất bản' : 'Bản nháp'}
    </button>
  );
}

function Row({
  item,
  onToggle,
  onEdit,
  onDelete,
}: {
  item: AdminCatalogItem;
  onToggle: ContentListProps['onToggle'];
  onEdit: ContentListProps['onEdit'];
  onDelete: ContentListProps['onDelete'];
}) {
  const meta =
    item.kind === 'exam'
      ? `${item.skill.toUpperCase()} · ${item.provider}`
      : item.kind === 'tip'
        ? `${item.skill?.toUpperCase() ?? '—'} · ${item.estimatedMinutes} phút`
        : `${(item as Extract<AdminCatalogItem, { kind: 'lesson' }>).track} · ${(item as Extract<AdminCatalogItem, { kind: 'lesson' }>).skill?.toUpperCase() ?? '—'} · ${(item as Extract<AdminCatalogItem, { kind: 'lesson' }>).estimatedMinutes} phút`;

  return (
    <div className="flex flex-col gap-3 border-b border-[#9382ff]/10 px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-[#10093a] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-[#9382ff]">
            {item.kind}
          </span>
          <span className="truncate font-semibold text-[#f4f0ff]">{item.title}</span>
          <span className="rounded bg-[#5046e4]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#c8bfff]">
            {item.level}
          </span>
          {item.kind === 'lesson' && item.track === 'practice' && !item.skill && (
            <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-300">
              Thiếu skill
            </span>
          )}
          {item.publicId && (
            <span className="font-mono text-[10px] text-[#918ea0]">{item.publicId}</span>
          )}
        </div>
        <p className="mt-1 font-mono text-[11px] text-[#918ea0]">
          {item.id} · {meta} · v{item.version}
        </p>
      </div>
      <div className="flex items-center gap-2 self-start sm:self-auto">
        <button
          type="button"
          onClick={() => onEdit(item.kind, item.id)}
          className="rounded-lg border border-[#9382ff]/25 px-3 py-1 text-xs font-bold text-[#c8bfff] hover:bg-[#10093a]"
        >
          Sửa
        </button>
        <PublishButton
          published={item.isPublished}
          onClick={() => onToggle(item.kind, item.id, !item.isPublished)}
        />
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`Xóa "${item.title}" (${item.kind})? Hành động này không thể hoàn tác.`)) {
              onDelete(item.kind, item.id);
            }
          }}
          className="rounded-lg border border-rose-500/30 px-3 py-1 text-xs font-bold text-rose-300 hover:bg-rose-950/40"
        >
          Xóa
        </button>
      </div>
    </div>
  );
}

export function ContentList({ items, loading, onToggle, onEdit, onDelete, onRefresh }: ContentListProps) {
  const exams = items.filter((item): item is Extract<AdminCatalogItem, { kind: 'exam' }> => item.kind === 'exam');
  const lessons = items.filter((item): item is Extract<AdminCatalogItem, { kind: 'lesson' }> => item.kind === 'lesson');
  const tips = items.filter((item): item is Extract<AdminCatalogItem, { kind: 'tip' }> => item.kind === 'tip');

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-black text-[#f4f0ff]">Nội dung</h2>
          <p className="mt-1 text-xs text-[#a8a6b7]">
            {exams.length} đề thi · {lessons.length} bài học · {tips.length} mẹo
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="rounded-lg border border-[#9382ff]/25 px-3 py-2 text-xs font-bold text-[#c8bfff] disabled:opacity-50"
        >
          {loading ? 'Đang tải…' : 'Tải lại'}
        </button>
      </div>

      {loading && !items.length ? (
        <div className="reflect-panel rounded-2xl p-10 text-center text-sm text-[#a8a6b7]">
          Đang tải nội dung…
        </div>
      ) : (
        <>
          <div className="reflect-panel overflow-hidden rounded-2xl">
            <h3 className="border-b border-[#9382ff]/15 px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#9382ff]">
              Đề thi
            </h3>
            {exams.length ? exams.map((item) => (
              <Row key={`exam-${item.id}`} item={item} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
            )) : (
              <p className="px-4 py-6 text-sm text-[#a8a6b7]">Chưa có đề thi.</p>
            )}
          </div>

          <div className="reflect-panel overflow-hidden rounded-2xl">
            <h3 className="border-b border-[#9382ff]/15 px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#9382ff]">
              Bài học
            </h3>
            {lessons.length ? lessons.map((item) => (
              <Row key={`lesson-${item.id}`} item={item} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
            )) : (
              <p className="px-4 py-6 text-sm text-[#a8a6b7]">Chưa có bài học.</p>
            )}
          </div>

          <div className="reflect-panel overflow-hidden rounded-2xl">
            <h3 className="border-b border-[#9382ff]/15 px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#9382ff]">
              Mẹo (Tipps)
            </h3>
            {tips.length ? tips.map((item) => (
              <Row key={`tip-${item.id}`} item={item} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
            )) : (
              <p className="px-4 py-6 text-sm text-[#a8a6b7]">Chưa có mẹo.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
