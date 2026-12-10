import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '../lib/api';
import { saveAdminBundle, validateAdminBundle } from './api';
import type {
  AdminBundle,
  AdminCatalogItem,
  AdminExamBundle,
  AdminKind,
  AdminLessonBundle,
  AdminTipBundle,
} from './types';
import { ExamForm } from './form/ExamForm';
import { LessonForm } from './form/LessonForm';
import {
  buildExamBundle,
  buildLessonBundle,
  buildTipBundle,
  emptyExamForm,
  emptyLessonForm,
  emptyTipForm,
  examFormFromBundle,
  lessonFormFromBundle,
  tipFormFromBundle,
} from './form/state';

interface FormEditorProps {
  items: AdminCatalogItem[];
  preset?: { kind: AdminKind; bundle: AdminBundle } | null;
  onPreview: (kind: AdminKind, bundle: AdminBundle) => void;
  onSaved: () => Promise<void> | void;
  onCancel: () => void;
  onNotice: (message: string) => void;
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const details = (error.details as { details?: unknown } | undefined)?.details;
    return typeof details === 'string' ? `${error.message}: ${details}` : error.message;
  }
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
}

function describeBundle(bundle: AdminBundle): string {
  if ('parts' in bundle.content) {
    const exam = bundle as AdminExamBundle;
    const items = exam.content.parts.reduce((total, part) => total + part.items.length, 0);
    return `${exam.content.parts.length} phần · ${items} câu hỏi · ${Object.keys(exam.keys.keys).length} đáp án`;
  }
  const lesson = bundle as AdminLessonBundle;
  const exercises = lesson.content.blocks.reduce(
    (total, block) => total + (block.type === 'exercise' ? block.items.length : 0),
    0
  );
  return `${lesson.content.blocks.length} block · ${exercises} câu luyện tập · ${Object.keys(lesson.keys.keys).length} đáp án`;
}

function normalizeForCompare(serialized: string): string {
  try {
    const parsed = JSON.parse(serialized) as { catalog?: { version?: number } };
    if (parsed?.catalog) parsed.catalog.version = 0;
    return JSON.stringify(parsed);
  } catch {
    return serialized;
  }
}

export function FormEditor({ items, preset, onPreview, onSaved, onCancel, onNotice }: FormEditorProps) {
  const [kind, setKind] = useState<AdminKind>('exam');
  const [exam, setExam] = useState(emptyExamForm);
  const [lesson, setLesson] = useState(emptyLessonForm);
  const [tip, setTip] = useState(emptyTipForm);
  const [validated, setValidated] = useState<AdminBundle | null>(null);
  const [busy, setBusy] = useState<'validate' | 'save' | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [originalSnapshot, setOriginalSnapshot] = useState<string | null>(null);
  const [originalVersion, setOriginalVersion] = useState<number | null>(null);

  // Load an existing bundle selected from the content list.
  useEffect(() => {
    if (!preset) return;
    setKind(preset.kind);
    let nextForm: unknown;
    if (preset.kind === 'exam') {
      nextForm = examFormFromBundle(preset.bundle as AdminExamBundle);
      setExam(nextForm as ReturnType<typeof examFormFromBundle>);
    } else if (preset.kind === 'lesson') {
      nextForm = lessonFormFromBundle(preset.bundle as AdminLessonBundle);
      setLesson(nextForm as ReturnType<typeof lessonFormFromBundle>);
    } else {
      nextForm = tipFormFromBundle(preset.bundle as AdminTipBundle);
      setTip(nextForm as ReturnType<typeof tipFormFromBundle>);
    }
    setOriginalSnapshot(JSON.stringify(nextForm));
    setOriginalVersion(preset.bundle.catalog.version);
    setValidated(null);
    setError('');
    setResult(`Đang sửa "${preset.bundle.catalog.id}" (v${preset.bundle.catalog.version}).`);
  }, [preset]);

  // Any edit invalidates the last successful validation.
  const serialized = useMemo(
    () => JSON.stringify(kind === 'exam' ? exam : kind === 'lesson' ? lesson : tip),
    [kind, exam, lesson, tip]
  );
  useEffect(() => {
    setValidated(null);
  }, [serialized]);

  // When editing an existing item, auto-bump version when content differs from the loaded version.
  useEffect(() => {
    if (!originalSnapshot || originalVersion === null) return;
    const changed = normalizeForCompare(serialized) !== normalizeForCompare(originalSnapshot);
    const desiredVersion = changed ? originalVersion + 1 : originalVersion;

    const bump = <T extends { catalog: { version: number } }>(form: T, setForm: (next: T) => void) => {
      if (form.catalog.version !== desiredVersion) {
        setForm({ ...form, catalog: { ...form.catalog, version: desiredVersion } });
      }
    };

    if (kind === 'exam') bump(exam, setExam);
    else if (kind === 'lesson') bump(lesson, setLesson as (next: typeof lesson) => void);
    else bump(tip, setTip as (next: typeof tip) => void);
  }, [serialized, originalSnapshot, originalVersion, kind, exam, lesson, tip]);

  const existing = useMemo(
    () => (validated ? items.find((item) => item.kind === kind && item.id === validated.catalog.id) : undefined),
    [validated, items, kind]
  );

  const buildBundle = () =>
    kind === 'exam' ? buildExamBundle(exam) : kind === 'lesson' ? buildLessonBundle(lesson) : buildTipBundle(tip);

  const changeKind = (next: AdminKind) => {
    setKind(next);
    setValidated(null);
    setError('');
    setResult('');
    setOriginalSnapshot(null);
    setOriginalVersion(null);
  };

  const reset = () => {
    if (kind === 'exam') setExam(emptyExamForm());
    else if (kind === 'lesson') setLesson(emptyLessonForm());
    else setTip(emptyTipForm());
    setValidated(null);
    setError('');
    setResult('');
    setOriginalSnapshot(null);
    setOriginalVersion(null);
  };

  const validate = async () => {
    setBusy('validate');
    setError('');
    setResult('');
    try {
      const next = await validateAdminBundle(kind, buildBundle());
      setValidated(next);
      setResult('Hợp lệ — sẵn sàng xem trước hoặc lưu.');
    } catch (reason) {
      setValidated(null);
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!validated) return;
    setBusy('save');
    setError('');
    setResult('');
    try {
      const saved = await saveAdminBundle(kind, validated, existing?.version);
      const version = (saved as { version?: number }).version;
      setResult(`Đã lưu ${kind} "${saved.id}"${version ? ` (v${version})` : ''}.`);
      setValidated(null);
      onNotice('Đã lưu nội dung.');
      await onSaved();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  };

  const targetVersion = validated && existing
    ? Math.max(existing.version + 1, validated.catalog.version)
    : validated?.catalog.version;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-black text-[#f4f0ff]">Nhập bằng form</h2>
          <p className="mt-1 text-xs text-[#a8a6b7]">
            Điền từng trường của đề thi hoặc bài học. Validate không ghi dữ liệu; Preview dùng trình học;
            Save mới ghi qua <code className="text-[#c8bfff]">/api/admin</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="rounded-lg border border-[#9382ff]/25 px-3 py-2 text-xs font-bold text-[#c8bfff]"
        >
          Làm mới form
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-[#9382ff]/20 p-1">
          {(['exam', 'lesson', 'tip'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => changeKind(value)}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                kind === value ? 'bg-[#5046e4] text-white' : 'text-[#a8a6b7] hover:text-[#f4f0ff]'
              }`}
            >
              {value === 'exam' ? 'Đề thi' : value === 'lesson' ? 'Bài học' : 'Mẹo thi'}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[#918ea0]">
          Stats và max score được server tính lại khi Validate.
        </p>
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

      {kind === 'exam' ? (
        <ExamForm form={exam} onChange={setExam} />
      ) : kind === 'lesson' ? (
        <LessonForm form={lesson} onChange={(next) => setLesson(next as typeof lesson)} mode="lesson" />
      ) : (
        <LessonForm form={tip} onChange={(next) => setTip(next as typeof tip)} mode="tip" />
      )}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-[#9382ff]/25 bg-[#060317]/95 p-3 shadow-xl backdrop-blur">
        <button
          type="button"
          onClick={() => void validate()}
          disabled={busy !== null}
          className="rounded-lg bg-[#5046e4] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          {busy === 'validate' ? 'Đang validate…' : 'Validate'}
        </button>
        <button
          type="button"
          onClick={() => validated && onPreview(kind, validated)}
          disabled={!validated || busy !== null}
          className="rounded-lg border border-[#9382ff]/30 px-4 py-2 text-xs font-bold text-[#c8bfff] disabled:opacity-40"
        >
          Preview
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!validated || busy !== null}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
        >
          {busy === 'save' ? 'Đang lưu…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy !== null}
          className="rounded-lg border border-[#9382ff]/20 px-4 py-2 text-xs font-bold text-[#a8a6b7] hover:text-[#f4f0ff] disabled:opacity-40"
        >
          Hủy
        </button>

        {validated && (
          <div className="min-w-0 flex-1 text-[11px] text-[#918ea0] sm:ml-2">
            <span className="font-semibold text-[#f4f0ff]">{validated.catalog.title || validated.catalog.id}</span>
            {' · '}
            {validated.catalog.id} · v{targetVersion}
            {' · '}
            {describeBundle(validated)}
            {' · '}
            {existing ? `cập nhật từ v${existing.version}` : 'tạo mới'}
          </div>
        )}
      </div>
    </section>
  );
}
