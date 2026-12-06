import { useMemo, useState } from 'react';
import { ApiError } from '../lib/api';
import { saveAdminBundle, validateAdminBundle } from './api';
import type {
  AdminBundle,
  AdminCatalogItem,
  AdminExamBundle,
  AdminKind,
  AdminLessonBundle,
} from './types';

interface ImportPanelProps {
  items: AdminCatalogItem[];
  onPreview: (kind: AdminKind, bundle: AdminBundle) => void;
  onSaved: () => Promise<void> | void;
  onNotice: (message: string) => void;
}

const PLACEHOLDER = `{
  "catalog": {
    "id": "goethe-b1-test-3",
    "kind": "exam",
    "level": "b1",
    "title": "Goethe-Zertifikat B1 - Lesen Test 3",
    "description": { "vi": "..." },
    "topics": ["..."],
    "availableModes": ["timed", "practice"],
    "defaultMode": "practice",
    "skill": "lesen",
    "provider": "goethe",
    "examNumber": 3,
    "format": "mini-test",
    "timing": { "kind": "countdown", "durationMinutes": 20, "allowPause": true, "navigation": "free" },
    "grading": { "method": "auto", "passingPercentage": 60 },
    "isProOnly": false,
    "isPublished": false,
    "version": 1
  },
  "content": { "examId": "goethe-b1-test-3", "version": 1, "parts": [] },
  "keys": { "contentId": "goethe-b1-test-3", "version": 1, "keys": {} }
}`;

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const details = (error.details as { details?: unknown } | undefined)?.details;
    return typeof details === 'string' ? `${error.message}: ${details}` : error.message;
  }
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
}

function bundleSummary(kind: AdminKind, bundle: AdminBundle): string {
  if (kind === 'exam') {
    const exam = bundle as AdminExamBundle;
    const items = exam.content.parts.reduce((total, part) => total + part.items.length, 0);
    return `${exam.content.parts.length} phần · ${items} câu hỏi · ${Object.keys(exam.keys.keys).length} đáp án`;
  }
  const lesson = bundle as AdminLessonBundle;
  const exercises = lesson.content.blocks.reduce(
    (total, block) => total + (block.type === 'exercise' ? block.items.length : 0),
    0
  );
  return `${lesson.content.blocks.length} khối · ${exercises} câu luyện tập · ${Object.keys(lesson.keys.keys).length} đáp án`;
}

export function ImportPanel({ items, onPreview, onSaved, onNotice }: ImportPanelProps) {
  const [kind, setKind] = useState<AdminKind>('exam');
  const [json, setJson] = useState('');
  const [bundle, setBundle] = useState<AdminBundle | null>(null);
  const [busy, setBusy] = useState<'validate' | 'save' | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');

  const existing = useMemo(
    () => (bundle ? items.find((item) => item.kind === kind && item.id === bundle.catalog.id) : undefined),
    [bundle, items, kind]
  );

  const changeKind = (next: AdminKind) => {
    setKind(next);
    setBundle(null);
    setError('');
    setResult('');
  };

  const readFile = async (file?: File) => {
    if (!file) return;
    setJson(await file.text());
    setBundle(null);
    setError('');
    setResult('');
  };

  const validate = async () => {
    setBusy('validate');
    setError('');
    setResult('');
    try {
      const raw: unknown = JSON.parse(json);
      const validated = await validateAdminBundle(kind, raw);
      setBundle(validated);
      setResult('Hợp lệ — sẵn sàng xem trước hoặc lưu.');
    } catch (reason) {
      setBundle(null);
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!bundle) return;
    setBusy('save');
    setError('');
    setResult('');
    try {
      const saved = await saveAdminBundle(kind, bundle, existing?.version);
      const version = (saved as { version?: number }).version;
      setResult(`Đã lưu ${kind} "${saved.id}"${version ? ` (v${version})` : ''}.`);
      // Force a fresh Validate before another Save so we never bump twice by accident.
      setBundle(null);
      onNotice('Đã lưu nội dung.');
      await onSaved();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  };

  const targetVersion = bundle && existing
    ? Math.max(existing.version + 1, bundle.catalog.version)
    : bundle?.catalog.version;

  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-black text-[#f4f0ff]">Import JSON</h2>
        <p className="mt-1 text-xs text-[#a8a6b7]">
          Dán bundle <code className="text-[#c8bfff]">{'{ catalog, content, keys }'}</code>. Validate không ghi dữ liệu;
          Preview dùng lại trình học và không lưu gì; Save mới ghi qua <code className="text-[#c8bfff]">/api/admin</code>.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-[#9382ff]/20 p-1">
          {(['exam', 'lesson'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => changeKind(value)}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                kind === value ? 'bg-[#5046e4] text-white' : 'text-[#a8a6b7] hover:text-[#f4f0ff]'
              }`}
            >
              {value === 'exam' ? 'Đề thi' : 'Bài học'}
            </button>
          ))}
        </div>
        <label className="cursor-pointer rounded-lg border border-[#9382ff]/25 px-3 py-2 text-xs font-bold text-[#c8bfff]">
          Chọn tệp .json
          <input
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(event) => void readFile(event.target.files?.[0])}
          />
        </label>
      </div>

      <textarea
        value={json}
        onChange={(event) => {
          setJson(event.target.value);
          setBundle(null);
          setResult('');
        }}
        spellCheck={false}
        placeholder={PLACEHOLDER}
        className="h-80 w-full resize-y rounded-2xl border border-[#9382ff]/20 bg-[#060317] p-4 font-mono text-xs leading-5 text-[#f4f0ff] outline-none focus:border-[#9382ff]/50"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void validate()}
          disabled={busy !== null || !json.trim()}
          className="rounded-lg bg-[#5046e4] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          {busy === 'validate' ? 'Đang validate…' : 'Validate'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (bundle) onPreview(kind, bundle);
          }}
          disabled={!bundle}
          className="rounded-lg border border-[#9382ff]/30 px-4 py-2 text-xs font-bold text-[#c8bfff] disabled:opacity-40"
        >
          Preview
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!bundle || busy !== null}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
        >
          {busy === 'save' ? 'Đang lưu…' : 'Save'}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-3 text-sm text-rose-200">
          {error}
        </p>
      )}
      {result && (
        <p className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3 text-sm text-emerald-200">
          {result}
        </p>
      )}

      {bundle && (
        <div className="reflect-panel rounded-2xl p-4 text-sm">
          <p className="font-semibold text-[#f4f0ff]">{bundle.catalog.title}</p>
          <p className="mt-1 font-mono text-[11px] text-[#918ea0]">
            {bundle.catalog.id} · {bundle.catalog.level} · v{targetVersion}
          </p>
          <p className="mt-2 text-xs text-[#a8a6b7]">{bundleSummary(kind, bundle)}</p>
          <p className="mt-2 text-xs text-[#c8bfff]">
            {existing ? `Cập nhật hiện có (v${existing.version} → v${targetVersion})` : 'Tạo mới'}
          </p>
        </div>
      )}
    </section>
  );
}
