import { AddButton, Field, LinesField, NumberInput, RemoveButton, TextArea, TextInput } from './controls';
import type { RubricForm } from './state';

export function TranscriptsEditor({
  stimuli,
  transcripts,
  onChange,
}: {
  stimuli: { value: string; label: string }[];
  transcripts: Record<string, { body: string; vocabIds?: string[] }>;
  onChange: (transcripts: Record<string, { body: string; vocabIds?: string[] }>) => void;
}) {
  if (!stimuli.length) {
    return (
      <p className="rounded-xl border border-dashed border-[#9382ff]/20 p-3 text-xs text-[#918ea0]">
        Chưa có stimulus audio nào. Thêm stimulus loại “Audio” trước.
      </p>
    );
  }

  const update = (id: string, patch: Partial<{ body: string; vocabIds?: string[] }>) => {
    onChange({
      ...transcripts,
      [id]: { ...(transcripts[id] ?? { body: '' }), ...patch },
    });
  };

  return (
    <div className="space-y-3">
      {stimuli.map((stimulus) => (
        <div key={stimulus.value} className="rounded-xl border border-[#9382ff]/20 bg-[#060317]/60 p-3">
          <p className="text-xs font-bold text-[#c8bfff]">{stimulus.label}</p>
          <Field label="Transcript">
            <TextArea
              value={transcripts[stimulus.value]?.body ?? ''}
              rows={4}
              onChange={(body) => update(stimulus.value, { body })}
            />
          </Field>
          <LinesField
            label="Vocab IDs (tuỳ chọn)"
            values={transcripts[stimulus.value]?.vocabIds ?? []}
            onChange={(vocabIds) => update(stimulus.value, { vocabIds })}
            rows={2}
          />
        </div>
      ))}
    </div>
  );
}

export function RubricsEditor({
  rubrics,
  onChange,
}: {
  rubrics: Record<string, RubricForm>;
  onChange: (rubrics: Record<string, RubricForm>) => void;
}) {
  const entries = Object.entries(rubrics);

  const addRubric = () => {
    const nextNumber = entries.length + 1;
    const id = `rubric-${nextNumber}`;
    onChange({
      ...rubrics,
      [id]: {
        id,
        criteria: [{ id: 'c1', label: '', maxPoints: 1 }],
      },
    });
  };

  const updateRubric = (key: string, next: RubricForm) => onChange({ ...rubrics, [key]: next });

  return (
    <div className="space-y-3">
      <AddButton label="Thêm rubric" onClick={addRubric} />
      {!entries.length && (
        <p className="rounded-xl border border-dashed border-[#9382ff]/20 p-3 text-xs text-[#918ea0]">
          Chưa có rubric. Rubric dùng cho câu viết / nói.
        </p>
      )}
      {entries.map(([key, rubric]) => (
        <div key={key} className="space-y-3 rounded-xl border border-[#9382ff]/20 bg-[#060317]/60 p-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <Field label="Rubric ID">
              <TextInput
                value={rubric.id}
                onChange={(id) => {
                  const next = { ...rubrics };
                  delete next[key];
                  next[key] = { ...rubric, id };
                  onChange(next);
                }}
              />
            </Field>
            <RemoveButton
              label="Xoá rubric"
              onClick={() => {
                const next = { ...rubrics };
                delete next[key];
                onChange(next);
              }}
            />
          </div>

          <div className="space-y-2">
            {rubric.criteria.map((criterion, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-[100px_1fr_110px_auto]">
                <TextInput
                  value={criterion.id}
                  onChange={(id) =>
                    updateRubric(key, {
                      ...rubric,
                      criteria: rubric.criteria.map((c, i) => (i === index ? { ...c, id } : c)),
                    })
                  }
                />
                <TextInput
                  value={criterion.label}
                  placeholder="Tiêu chí"
                  onChange={(label) =>
                    updateRubric(key, {
                      ...rubric,
                      criteria: rubric.criteria.map((c, i) => (i === index ? { ...c, label } : c)),
                    })
                  }
                />
                <NumberInput
                  value={criterion.maxPoints}
                  onChange={(maxPoints) =>
                    updateRubric(key, {
                      ...rubric,
                      criteria: rubric.criteria.map((c, i) =>
                        i === index ? { ...c, maxPoints } : c
                      ),
                    })
                  }
                />
                <RemoveButton
                  label="Xoá"
                  onClick={() =>
                    updateRubric(key, {
                      ...rubric,
                      criteria: rubric.criteria.filter((_, i) => i !== index),
                    })
                  }
                />
              </div>
            ))}
            <AddButton
              label="Thêm tiêu chí"
              onClick={() =>
                updateRubric(key, {
                  ...rubric,
                  criteria: [
                    ...rubric.criteria,
                    { id: `c${rubric.criteria.length + 1}`, label: '', maxPoints: 1 },
                  ],
                })
              }
            />
          </div>
        </div>
      ))}
    </div>
  );
}
