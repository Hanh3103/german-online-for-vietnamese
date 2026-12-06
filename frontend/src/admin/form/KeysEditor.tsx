import type { ChoiceOption, ItemType } from '@tiengduc/api-contracts';
import type { PreviewKey } from '../types';
import {
  AddButton,
  Field,
  LinesField,
  LocalizedFields,
  Row,
  Select,
  TextInput,
} from './controls';

export interface KeyTarget {
  id: string;
  type: ItemType;
  options?: ChoiceOption[];
}

const ANSWER_KINDS = [
  { value: 'choice' as const, label: 'Lựa chọn / true-false' },
  { value: 'text' as const, label: 'Văn bản (accepted)' },
  { value: 'rubric' as const, label: 'Rubric' },
];

function defaultKey(target: KeyTarget): PreviewKey {
  if (target.type === 'multiple-choice') {
    return { answer: { kind: 'choice', optionId: target.options?.[0]?.id ?? '' } };
  }
  if (target.type === 'true-false') {
    return { answer: { kind: 'choice', optionId: 'true' } };
  }
  if (target.type === 'matching') {
    return { answer: { kind: 'choice', optionId: target.options?.[0]?.id ?? '' } };
  }
  if (target.type === 'writing' || target.type === 'speaking') {
    return { answer: { kind: 'rubric', rubricId: '' } };
  }
  return { answer: { kind: 'text', accepted: [] } };
}

export function KeysEditor({
  targets,
  keys,
  rubricIds,
  stimulusOptions,
  onChange,
}: {
  targets: KeyTarget[];
  keys: Record<string, PreviewKey>;
  rubricIds: string[];
  stimulusOptions: { value: string; label: string }[];
  onChange: (keys: Record<string, PreviewKey>) => void;
}) {
  const update = (id: string, next: PreviewKey) => onChange({ ...keys, [id]: next });

  const setAnswerKind = (target: KeyTarget, kind: PreviewKey['answer']['kind']) => {
    const current = keys[target.id] ?? defaultKey(target);
    if (kind === current.answer.kind) return;
    if (kind === 'choice') {
      const optionId =
        target.type === 'true-false'
          ? 'true'
          : target.options?.[0]?.id ?? '';
      update(target.id, { ...current, answer: { kind: 'choice', optionId } });
    } else if (kind === 'text') {
      update(target.id, { ...current, answer: { kind: 'text', accepted: [] } });
    } else {
      update(target.id, { ...current, answer: { kind: 'rubric', rubricId: rubricIds[0] ?? '' } });
    }
  };

  const initializeAll = () => {
    onChange(
      targets.reduce<Record<string, PreviewKey>>(
        (acc, target) => ({ ...acc, [target.id]: keys[target.id] ?? defaultKey(target) }),
        {}
      )
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-[#918ea0]">
          Một đáp án cho mỗi câu hỏi. Có thể đặt mặc định rồi sửa lại.
        </p>
        <AddButton label="Tạo đáp án mặc định cho tất cả" onClick={initializeAll} />
      </div>

      {!targets.length && (
        <p className="rounded-xl border border-dashed border-[#9382ff]/20 p-3 text-xs text-[#918ea0]">
          Chưa có câu hỏi nào — thêm câu hỏi ở phần nội dung trước.
        </p>
      )}

      {targets.map((target) => {
        const key = keys[target.id] ?? defaultKey(target);
        const answer = key.answer;
        return (
          <details key={target.id} className="rounded-xl border border-[#9382ff]/20 bg-[#060317]/60">
            <summary className="cursor-pointer px-3 py-2 text-xs font-bold text-[#c8bfff]">
              {target.id} <span className="font-normal text-[#918ea0]">· {target.type}</span>
            </summary>
            <div className="space-y-3 border-t border-[#9382ff]/10 p-3">
              <Row>
                <Field label="Kiểu đáp án">
                  <Select
                    value={answer.kind}
                    onChange={(kind) => setAnswerKind(target, kind)}
                    options={ANSWER_KINDS}
                  />
                </Field>

                {answer.kind === 'choice' && (
                  <Field label="Đáp án đúng">
                    {target.type === 'true-false' ? (
                      <Select
                        value={answer.optionId}
                        onChange={(optionId) => update(target.id, { ...key, answer: { kind: 'choice', optionId } })}
                        options={[
                          { value: 'true', label: 'true' },
                          { value: 'false', label: 'false' },
                        ]}
                      />
                    ) : target.options?.length ? (
                      <Select
                        value={answer.optionId}
                        onChange={(optionId) => update(target.id, { ...key, answer: { kind: 'choice', optionId } })}
                        options={target.options.map((option) => ({
                          value: option.id,
                          label: `${option.label} — ${option.text}`.trim(),
                        }))}
                      />
                    ) : (
                      <TextInput
                        value={answer.optionId}
                        onChange={(optionId) => update(target.id, { ...key, answer: { kind: 'choice', optionId } })}
                        placeholder="option id / true / false"
                      />
                    )}
                  </Field>
                )}
              </Row>

              {answer.kind === 'text' && (
                <LinesField
                  label="Các đáp án được chấp nhận"
                  values={answer.accepted}
                  onChange={(accepted) =>
                    update(target.id, { ...key, answer: { kind: 'text', accepted } })
                  }
                />
              )}

              {answer.kind === 'rubric' && (
                <Field label="Rubric ID">
                  {rubricIds.length ? (
                    <Select
                      value={answer.rubricId}
                      onChange={(rubricId) =>
                        update(target.id, { ...key, answer: { kind: 'rubric', rubricId } })
                      }
                      options={rubricIds.map((id) => ({ value: id, label: id }))}
                      allowEmpty
                    />
                  ) : (
                    <TextInput
                      value={answer.rubricId}
                      onChange={(rubricId) =>
                        update(target.id, { ...key, answer: { kind: 'rubric', rubricId } })
                      }
                    />
                  )}
                </Field>
              )}

              <LocalizedFields
                label="Giải thích (tuỳ chọn)"
                value={key.explanation ?? { vi: '' }}
                onChange={(explanation) => update(target.id, { ...key, explanation })}
                rows={2}
              />

              <Row>
                <Field label="Stimulus cho evidence (tuỳ chọn)">
                  <Select
                    value={key.evidence?.stimulusId ?? ''}
                    onChange={(stimulusId) =>
                      update(target.id, {
                        ...key,
                        evidence: {
                          stimulusId,
                          quote: key.evidence?.quote ?? '',
                        },
                      })
                    }
                    options={stimulusOptions}
                    allowEmpty
                  />
                </Field>
                <Field label="Trích dẫn evidence">
                  <TextInput
                    value={key.evidence?.quote ?? ''}
                    onChange={(quote) =>
                      update(target.id, {
                        ...key,
                        evidence: {
                          stimulusId: key.evidence?.stimulusId ?? '',
                          quote,
                        },
                      })
                    }
                  />
                </Field>
              </Row>
            </div>
          </details>
        );
      })}
    </div>
  );
}
