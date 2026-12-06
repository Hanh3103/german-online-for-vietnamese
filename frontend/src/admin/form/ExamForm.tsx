import type { ContentMode, ExamDoc, ExamItem, ExamPart, Stimulus } from '@tiengduc/api-contracts';
import { Card, Checkbox, Field, LinesField, LocalizedFields, NumberInput, OptionalNumberInput, Row, Select, TextArea, TextInput } from './controls';
import { AddButton, EmptyHint } from './controls';
import { ItemEditor } from './ItemEditor';
import { KeysEditor, type KeyTarget } from './KeysEditor';
import { StimulusEditor } from './StimulusEditor';
import { RubricsEditor, TranscriptsEditor } from './AuxEditors';
import { emptyPart, type ExamFormState } from './state';

function newStimulus(type: Stimulus['type'], id: string): Stimulus {
  if (type === 'text') return { id, type: 'text', body: '', format: 'plain' };
  if (type === 'audio') return { id, type: 'audio', url: '', durationSeconds: 0, maxPlays: 1 };
  return { id, type: 'image', url: '', alt: '' };
}

function newItem(id: string, number: number): ExamItem {
  return {
    id,
    type: 'multiple-choice',
    number,
    prompt: '',
    points: 1,
    options: [
      { id: 'a', label: 'A', text: '' },
      { id: 'b', label: 'B', text: '' },
    ],
  };
}

export function ExamForm({
  form,
  onChange,
}: {
  form: ExamFormState;
  onChange: (form: ExamFormState) => void;
}) {
  const catalog = form.catalog;
  const update = (patch: Partial<ExamFormState>) => onChange({ ...form, ...patch });
  const setCatalog = (patch: Partial<ExamDoc>) => update({ catalog: { ...catalog, ...patch } });

  const updatePart = (index: number, patch: Partial<ExamPart>) => {
    update({
      parts: form.parts.map((part, i) => (i === index ? { ...part, ...patch } : part)),
    });
  };

  const setStimuli = (partIndex: number, stimuli: Stimulus[]) =>
    updatePart(partIndex, { stimuli });

  const setItems = (partIndex: number, items: ExamItem[]) => updatePart(partIndex, { items });

  const toggleMode = (mode: ContentMode, checked: boolean) => {
    const modes = checked
      ? [...new Set([...catalog.availableModes, mode])]
      : catalog.availableModes.filter((candidate) => candidate !== mode);
    const availableModes: ContentMode[] = modes.length ? modes : ['practice'];
    setCatalog({
      availableModes,
      defaultMode: availableModes.includes(catalog.defaultMode) ? catalog.defaultMode : availableModes[0],
    });
  };

  const targets: KeyTarget[] = form.parts.flatMap((part) =>
    part.items.map((item) => ({
      id: item.id,
      type: item.type,
      options:
        item.type === 'multiple-choice'
          ? item.options
          : item.type === 'matching'
            ? part.optionPools?.[item.poolId] ?? []
            : undefined,
    }))
  );

  const audioStimuli = form.parts.flatMap((part) =>
    part.stimuli
      .filter((stimulus) => stimulus.type === 'audio')
      .map((stimulus) => ({
        value: stimulus.id,
        label: `${stimulus.id} · ${part.title || `Phần ${part.number}`}`,
      }))
  );

  const stimulusOptions = [
    ...new Map(
      form.parts.flatMap((part) =>
        part.stimuli.map((stimulus) => [
          stimulus.id,
          { value: stimulus.id, label: `${stimulus.id} (${part.title || `Phần ${part.number}`})` },
        ])
      )
    ).values(),
  ];

  return (
    <div className="space-y-5">
      <Card title="Thông tin đề thi" description="Các trường catalog của đề.">
        <Row cols={3}>
          <Field label="ID (bắt buộc)">
            <TextInput value={catalog.id} onChange={(id) => setCatalog({ id })} />
          </Field>
          <Field label="Version">
            <NumberInput value={catalog.version} min={1} onChange={(version) => setCatalog({ version })} />
          </Field>
          <Field label="Level">
            <Select
              value={catalog.level}
              onChange={(level) => setCatalog({ level })}
              options={['a1', 'a2', 'b1', 'b2', 'c1'].map((value) => ({ value: value as typeof catalog.level, label: value.toUpperCase() }))}
            />
          </Field>
        </Row>

        <Field label="Tiêu đề (bắt buộc)">
          <TextInput value={catalog.title} onChange={(title) => setCatalog({ title })} />
        </Field>

        <LocalizedFields
          label="Mô tả"
          value={catalog.description}
          onChange={(description) => setCatalog({ description })}
        />

        <LocalizedFields
          label="Card note (tuỳ chọn)"
          value={catalog.cardNote ?? { vi: '' }}
          onChange={(cardNote) => setCatalog({ cardNote })}
          rows={2}
        />

        <Row cols={3}>
          <Field label="Ảnh cover (URL, tuỳ chọn)">
            <TextInput
              value={catalog.cover?.imageUrl ?? ''}
              onChange={(imageUrl) =>
                setCatalog({ cover: imageUrl.trim() ? { imageUrl } : undefined })
              }
            />
          </Field>
          <Field label="Skill">
            <Select
              value={catalog.skill}
              onChange={(skill) => setCatalog({ skill })}
              options={[
                { value: 'lesen', label: 'Lesen' },
                { value: 'hoeren', label: 'Hören' },
                { value: 'schreiben', label: 'Schreiben' },
                { value: 'sprechen', label: 'Sprechen' },
              ]}
            />
          </Field>
          <Field label="Provider">
            <Select
              value={catalog.provider}
              onChange={(provider) => setCatalog({ provider })}
              options={[
                { value: 'goethe', label: 'Goethe' },
                { value: 'telc', label: 'telc' },
                { value: 'oesd', label: 'ÖSD' },
                { value: 'testdaf', label: 'TestDaF' },
              ]}
            />
          </Field>
        </Row>

        <Row cols={3}>
          <Field label="Số đề">
            <NumberInput value={catalog.examNumber} min={1} onChange={(examNumber) => setCatalog({ examNumber })} />
          </Field>
          <Field label="Set ID (tuỳ chọn)">
            <TextInput
              value={catalog.setId ?? ''}
              onChange={(setId) => setCatalog({ setId: setId.trim() ? setId : undefined })}
            />
          </Field>
          <Field label="Format">
            <Select
              value={catalog.format}
              onChange={(format) => setCatalog({ format })}
              options={[
                { value: 'full-simulation', label: 'Full simulation' },
                { value: 'section-practice', label: 'Section practice' },
                { value: 'mini-test', label: 'Mini test' },
              ]}
            />
          </Field>
        </Row>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#9382ff]/15 p-3">
            <p className="text-xs font-bold text-[#a8a6b7]">Chế độ</p>
            <div className="mt-2 flex flex-wrap gap-4">
              <Checkbox
                label="Timed"
                checked={catalog.availableModes.includes('timed')}
                onChange={(checked) => toggleMode('timed', checked)}
              />
              <Checkbox
                label="Practice"
                checked={catalog.availableModes.includes('practice')}
                onChange={(checked) => toggleMode('practice', checked)}
              />
            </div>
            <Field label="Chế độ mặc định">
              <Select
                value={catalog.defaultMode}
                onChange={(defaultMode) => setCatalog({ defaultMode })}
                options={catalog.availableModes.map((mode) => ({ value: mode, label: mode }))}
              />
            </Field>
          </div>
          <div className="flex flex-col justify-center gap-3 rounded-xl border border-[#9382ff]/15 p-3">
            <Checkbox label="Pro only" checked={catalog.isProOnly} onChange={(isProOnly) => setCatalog({ isProOnly })} />
            <Checkbox
              label="Xuất bản (isPublished)"
              checked={catalog.isPublished}
              onChange={(isPublished) => setCatalog({ isPublished })}
            />
            <p className="text-[10px] text-[#918ea0]">
              Xuất bản yêu cầu có đủ đáp án cho mọi câu hỏi.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[#9382ff]/15 p-3">
          <p className="text-xs font-bold text-[#a8a6b7]">Timing</p>
          <Row cols={4}>
            <Field label="Kiểu">
              <Select
                value={catalog.timing.kind}
                onChange={(kind) => setCatalog({ timing: { ...catalog.timing, kind } })}
                options={[
                  { value: 'countdown', label: 'Countdown' },
                  { value: 'audio-paced', label: 'Audio-paced' },
                  { value: 'per-task', label: 'Per task' },
                ]}
              />
            </Field>
            <Field label="Số phút">
              <NumberInput
                value={catalog.timing.durationMinutes}
                min={1}
                onChange={(durationMinutes) => setCatalog({ timing: { ...catalog.timing, durationMinutes } })}
              />
            </Field>
            <Field label="Điều hướng">
              <Select
                value={catalog.timing.navigation}
                onChange={(navigation) => setCatalog({ timing: { ...catalog.timing, navigation } })}
                options={[
                  { value: 'free', label: 'Free' },
                  { value: 'sequential', label: 'Sequential' },
                ]}
              />
            </Field>
            <div className="flex items-end pb-2">
              <Checkbox
                label="Cho phép tạm dừng"
                checked={catalog.timing.allowPause}
                onChange={(allowPause) => setCatalog({ timing: { ...catalog.timing, allowPause } })}
              />
            </div>
          </Row>
        </div>

        <div className="rounded-xl border border-[#9382ff]/15 p-3">
          <p className="text-xs font-bold text-[#a8a6b7]">Grading</p>
          <Row cols={3}>
            <Field label="Phương thức">
              <Select
                value={catalog.grading.method}
                onChange={(method) => setCatalog({ grading: { ...catalog.grading, method } })}
                options={[
                  { value: 'auto', label: 'Auto' },
                  { value: 'ai', label: 'AI' },
                  { value: 'hybrid', label: 'Hybrid' },
                ]}
              />
            </Field>
            <Field label="Tỷ lệ đạt (%)">
              <NumberInput
                value={catalog.grading.passingPercentage}
                min={1}
                onChange={(passingPercentage) =>
                  setCatalog({ grading: { ...catalog.grading, passingPercentage } })
                }
              />
            </Field>
            <Field label="Target score (tuỳ chọn)" hint="Max score do server tính từ điểm các câu.">
              <OptionalNumberInput
                value={catalog.grading.targetScore}
                onChange={(targetScore) =>
                  setCatalog({
                    grading: {
                      ...catalog.grading,
                      ...(targetScore !== undefined ? { targetScore } : { targetScore: undefined }),
                    },
                  })
                }
              />
            </Field>
          </Row>
        </div>
      </Card>

      <Card
        title="Phần thi"
        description="Mỗi phần gồm stimuli, option pools và câu hỏi."
        actions={<AddButton label="Thêm phần" onClick={() => update({ parts: [...form.parts, emptyPart(form.parts.length + 1)] })} />}
      >
        {!form.parts.length && <EmptyHint>Chưa có phần nào.</EmptyHint>}

        {form.parts.map((part, partIndex) => (
          <div key={partIndex} className="space-y-3 rounded-2xl border border-[#9382ff]/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#9382ff]">
                Phần #{partIndex + 1}
              </p>
              <button
                type="button"
                onClick={() => update({ parts: form.parts.filter((_, i) => i !== partIndex) })}
                className="rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-bold text-rose-300"
              >
                Xoá phần
              </button>
            </div>

            <Row cols={3}>
              <Field label="ID phần">
                <TextInput value={part.id} onChange={(id) => updatePart(partIndex, { id })} />
              </Field>
              <Field label="Số phần">
                <NumberInput value={part.number} min={1} onChange={(number) => updatePart(partIndex, { number })} />
              </Field>
              <Field label="Tiêu đề">
                <TextInput value={part.title} onChange={(title) => updatePart(partIndex, { title })} />
              </Field>
            </Row>
            <Field label="Hướng dẫn">
              <TextArea
                value={part.instructions}
                rows={2}
                onChange={(instructions) => updatePart(partIndex, { instructions })}
              />
            </Field>

            <div className="rounded-xl border border-[#9382ff]/15 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#a8a6b7]">Pacing (tuỳ chọn)</p>
                <Checkbox
                  label="Bật pacing"
                  checked={!!part.pacing}
                  onChange={(checked) =>
                    updatePart(partIndex, {
                      pacing: checked ? { prepSeconds: 0, answerSeconds: 0 } : undefined,
                    })
                  }
                />
              </div>
              {part.pacing && (
                <Row>
                  <Field label="Chuẩn bị (giây)">
                    <NumberInput
                      value={part.pacing.prepSeconds}
                      onChange={(prepSeconds) =>
                        updatePart(partIndex, { pacing: { ...part.pacing!, prepSeconds } })
                      }
                    />
                  </Field>
                  <Field label="Trả lời (giây)">
                    <NumberInput
                      value={part.pacing.answerSeconds}
                      onChange={(answerSeconds) =>
                        updatePart(partIndex, { pacing: { ...part.pacing!, answerSeconds } })
                      }
                    />
                  </Field>
                </Row>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#a8a6b7]">Stimuli</p>
                <div className="flex flex-wrap gap-2">
                  <AddButton
                    label="Text"
                    onClick={() =>
                      setStimuli(partIndex, [
                        ...part.stimuli,
                        newStimulus('text', `${part.id}-stimulus-${part.stimuli.length + 1}`),
                      ])
                    }
                  />
                  <AddButton
                    label="Audio"
                    onClick={() =>
                      setStimuli(partIndex, [
                        ...part.stimuli,
                        newStimulus('audio', `${part.id}-stimulus-${part.stimuli.length + 1}`),
                      ])
                    }
                  />
                  <AddButton
                    label="Image"
                    onClick={() =>
                      setStimuli(partIndex, [
                        ...part.stimuli,
                        newStimulus('image', `${part.id}-stimulus-${part.stimuli.length + 1}`),
                      ])
                    }
                  />
                </div>
              </div>
              {!part.stimuli.length && <EmptyHint>Chưa có stimulus.</EmptyHint>}
              {part.stimuli.map((stimulus, stimulusIndex) => (
                <StimulusEditor
                  key={stimulusIndex}
                  stimulus={stimulus}
                  index={stimulusIndex}
                  onChange={(next) =>
                    setStimuli(
                      partIndex,
                      part.stimuli.map((current, i) => (i === stimulusIndex ? next : current))
                    )
                  }
                  onRemove={() =>
                    setStimuli(partIndex, part.stimuli.filter((_, i) => i !== stimulusIndex))
                  }
                />
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#a8a6b7]">Option pools (cho matching)</p>
                <AddButton
                  label="Thêm pool"
                  onClick={() => {
                    const poolId = `pool-${Object.keys(part.optionPools ?? {}).length + 1}`;
                    updatePart(partIndex, {
                      optionPools: {
                        ...(part.optionPools ?? {}),
                        [poolId]: [
                          { id: 'a', label: 'A', text: '' },
                          { id: 'b', label: 'B', text: '' },
                        ],
                      },
                    });
                  }}
                />
              </div>
              {!Object.keys(part.optionPools ?? {}).length && (
                <EmptyHint>Không có option pool.</EmptyHint>
              )}
              {Object.entries(part.optionPools ?? {}).map(([poolId, options]) => (
                <div key={poolId} className="space-y-2 rounded-xl border border-[#9382ff]/15 p-3">
                  <div className="flex items-end justify-between gap-2">
                    <Field label="Pool ID">
                      <TextInput
                        value={poolId}
                        onChange={(nextId) => {
                          const entries = Object.entries(part.optionPools ?? {});
                          const updated = Object.fromEntries(
                            entries.map(([key, value]) => [key === poolId ? nextId : key, value])
                          );
                          updatePart(partIndex, { optionPools: updated });
                        }}
                      />
                    </Field>
                    <button
                      type="button"
                      onClick={() => {
                        const entries = Object.entries(part.optionPools ?? {}).filter(([key]) => key !== poolId);
                        updatePart(partIndex, { optionPools: Object.fromEntries(entries) });
                      }}
                      className="rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-bold text-rose-300"
                    >
                      Xoá pool
                    </button>
                  </div>
                  {options.map((option, optionIndex) => (
                    <div key={optionIndex} className="grid gap-2 sm:grid-cols-[90px_90px_1fr_auto]">
                      <TextInput
                        value={option.id}
                        onChange={(id) =>
                          updatePart(partIndex, {
                            optionPools: {
                              ...(part.optionPools ?? {}),
                              [poolId]: options.map((current, i) => (i === optionIndex ? { ...current, id } : current)),
                            },
                          })
                        }
                      />
                      <TextInput
                        value={option.label}
                        onChange={(label) =>
                          updatePart(partIndex, {
                            optionPools: {
                              ...(part.optionPools ?? {}),
                              [poolId]: options.map((current, i) => (i === optionIndex ? { ...current, label } : current)),
                            },
                          })
                        }
                      />
                      <TextInput
                        value={option.text}
                        onChange={(text) =>
                          updatePart(partIndex, {
                            optionPools: {
                              ...(part.optionPools ?? {}),
                              [poolId]: options.map((current, i) => (i === optionIndex ? { ...current, text } : current)),
                            },
                          })
                        }
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updatePart(partIndex, {
                            optionPools: {
                              ...(part.optionPools ?? {}),
                              [poolId]: options.filter((_, i) => i !== optionIndex),
                            },
                          })
                        }
                        className="rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-bold text-rose-300"
                      >
                        Xoá
                      </button>
                    </div>
                  ))}
                  <AddButton
                    label="Thêm lựa chọn"
                    onClick={() =>
                      updatePart(partIndex, {
                        optionPools: {
                          ...(part.optionPools ?? {}),
                          [poolId]: [...options, { id: `o${options.length + 1}`, label: '', text: '' }],
                        },
                      })
                    }
                  />
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#a8a6b7]">Câu hỏi</p>
                <AddButton
                  label="Thêm câu hỏi"
                  onClick={() =>
                    setItems(partIndex, [
                      ...part.items,
                      newItem(`${part.id}-item-${part.items.length + 1}`, part.items.length + 1),
                    ])
                  }
                />
              </div>
              {!part.items.length && <EmptyHint>Chưa có câu hỏi.</EmptyHint>}
              {part.items.map((item, itemIndex) => (
                <ItemEditor
                  key={itemIndex}
                  item={item}
                  index={itemIndex}
                  stimulusOptions={stimulusOptions}
                  poolOptions={Object.keys(part.optionPools ?? {})}
                  onChange={(next) =>
                    setItems(
                      partIndex,
                      part.items.map((current, i) => (i === itemIndex ? next : current))
                    )
                  }
                  onRemove={() =>
                    setItems(partIndex, part.items.filter((_, i) => i !== itemIndex))
                  }
                />
              ))}
            </div>
          </div>
        ))}
      </Card>

      <Card title="Đáp án" description="Chọn đáp án đúng, giải thích và evidence cho từng câu.">
        <KeysEditor
          targets={targets}
          keys={form.keys}
          rubricIds={Object.keys(form.rubrics)}
          stimulusOptions={stimulusOptions}
          onChange={(keys) => update({ keys })}
        />
      </Card>

      <Card title="Transcripts" description="Lời thoại cho stimulus audio (dùng cho bài nghe).">
        <TranscriptsEditor
          stimuli={audioStimuli}
          transcripts={form.transcripts}
          onChange={(transcripts) => update({ transcripts })}
        />
      </Card>

      <Card title="Rubrics" description="Tiêu chí chấm cho câu viết / nói.">
        <RubricsEditor rubrics={form.rubrics} onChange={(rubrics) => update({ rubrics })} />
      </Card>
    </div>
  );
}
