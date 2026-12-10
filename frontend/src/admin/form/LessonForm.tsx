import type { ExamItem, LessonBlock, LessonDoc, Stimulus, TipDoc } from '@tiengduc/api-contracts';
import {
  AddButton,
  Card,
  Checkbox,
  EmptyHint,
  Field,
  LinesField,
  LocalizedFields,
  NumberInput,
  Row,
  Select,
  TextArea,
  TextInput,
} from './controls';
import { ItemEditor } from './ItemEditor';
import { KeysEditor, type KeyTarget } from './KeysEditor';
import { StimulusEditor } from './StimulusEditor';
import { RubricsEditor, TranscriptsEditor } from './AuxEditors';
import type { LessonFormState, TipFormState } from './state';

function newBlock(type: LessonBlock['type'], id: string): LessonBlock {
  switch (type) {
    case 'text':
      return { id, type: 'text', body: { vi: '' }, format: 'markdown' };
    case 'tip':
      return { id, type: 'tip', body: { vi: '' } };
    case 'vocab':
      return { id, type: 'vocab', entryIds: [] };
    case 'media':
      return { id, type: 'media', stimulus: { id: `${id}-stimulus`, type: 'image', url: '', alt: '' } };
    case 'exercise':
      return { id, type: 'exercise', stimuli: [], items: [] };
  }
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

function newStimulus(type: Stimulus['type'], id: string): Stimulus {
  if (type === 'text') return { id, type: 'text', body: '', format: 'plain' };
  if (type === 'audio') return { id, type: 'audio', url: '', durationSeconds: 0, maxPlays: 1 };
  return { id, type: 'image', url: '', alt: '' };
}

export function LessonForm({
  form,
  onChange,
  mode = 'lesson',
}: {
  form: LessonFormState | TipFormState;
  onChange: (form: LessonFormState | TipFormState) => void;
  mode?: 'lesson' | 'tip';
}) {
  const catalog = form.catalog;
  // Practice lessons are listed inside the per-skill tabs (Lesen, Hören, …),
  // so they cannot be shown to learners without a skill.
  const skillRequired = mode === 'lesson' && (catalog as LessonDoc).track === 'practice';
  const update = (patch: Partial<LessonFormState | TipFormState>) =>
    onChange({ ...form, ...patch } as LessonFormState | TipFormState);
  const setCatalog = (patch: Partial<LessonDoc | TipDoc>) =>
    onChange({ ...form, catalog: { ...catalog, ...patch } } as LessonFormState | TipFormState);

  const updateBlock = (index: number, block: LessonBlock) => {
    update({ blocks: form.blocks.map((current, i) => (i === index ? block : current)) });
  };

  const targets: KeyTarget[] = form.blocks.flatMap((block) =>
    block.type === 'exercise'
      ? block.items.map((item) => ({
          id: item.id,
          type: item.type,
          options: item.type === 'multiple-choice' ? item.options : undefined,
        }))
      : []
  );

  const audioStimuli = form.blocks.flatMap((block) => {
    if (block.type === 'media' && block.stimulus.type === 'audio') {
      return [{ value: block.stimulus.id, label: `${block.stimulus.id} · ${block.id}` }];
    }
    if (block.type === 'exercise') {
      return (block.stimuli ?? [])
        .filter((stimulus) => stimulus.type === 'audio')
        .map((stimulus) => ({ value: stimulus.id, label: `${stimulus.id} · ${block.id}` }));
    }
    return [];
  });

  const stimulusOptions = [
    ...new Map(
      form.blocks.flatMap((block) => {
        if (block.type === 'media') {
          return [[block.stimulus.id, { value: block.stimulus.id, label: `${block.stimulus.id} · ${block.id}` }]];
        }
        if (block.type === 'exercise') {
          return (block.stimuli ?? []).map((stimulus) => [
            stimulus.id,
            { value: stimulus.id, label: `${stimulus.id} · ${block.id}` },
          ]);
        }
        return [];
      })
    ).values(),
  ];

  return (
    <div className="space-y-5">
      <Card
        title={mode === 'tip' ? 'Thông tin mẹo (Tipp)' : 'Thông tin bài học'}
        description={mode === 'tip' ? 'Các trường catalog của mẹo thi.' : 'Các trường catalog của bài học.'}
      >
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

        <Row cols={2}>
          {mode === 'lesson' && (
            <Field label="Theme (bắt buộc)">
              <TextInput
                value={(catalog as LessonDoc).theme ?? ''}
                onChange={(theme) => setCatalog({ theme })}
              />
            </Field>
          )}
          <Field label={skillRequired ? 'Skill (bắt buộc cho Practice)' : 'Skill (tuỳ chọn)'}>
            <Select
              value={catalog.skill ?? ''}
              onChange={(skill) => setCatalog({ skill: skill ? skill : undefined })}
              options={[
                { value: 'lesen', label: 'Lesen' },
                { value: 'hoeren', label: 'Hören' },
                { value: 'schreiben', label: 'Schreiben' },
                { value: 'sprechen', label: 'Sprechen' },
              ]}
              allowEmpty={!skillRequired}
            />
          </Field>
          {mode === 'tip' && (
            <Field label="Số phút">
              <NumberInput
                value={catalog.estimatedMinutes}
                min={1}
                onChange={(estimatedMinutes) => setCatalog({ estimatedMinutes })}
              />
            </Field>
          )}
        </Row>

        {mode === 'lesson' && (
          <Row cols={2}>
            <Field label="Track">
              <Select
                value={(catalog as LessonDoc).track}
                onChange={(track) => setCatalog({ track })}
                options={[
                  { value: 'practice', label: 'Practice' },
                  { value: 'vocabulary', label: 'Vocabulary' },
                  { value: 'grammar', label: 'Grammar' },
                ]}
              />
            </Field>
            <Field label="Số phút">
              <NumberInput
                value={catalog.estimatedMinutes}
                min={1}
                onChange={(estimatedMinutes) => setCatalog({ estimatedMinutes })}
              />
            </Field>
          </Row>
        )}

        <div className="flex flex-wrap items-center gap-5 rounded-xl border border-[#9382ff]/15 p-3">
          <Checkbox label="Pro only" checked={catalog.isProOnly} onChange={(isProOnly) => setCatalog({ isProOnly })} />
          <Checkbox
            label="Xuất bản (isPublished)"
            checked={catalog.isPublished}
            onChange={(isPublished) => setCatalog({ isPublished })}
          />
          <span className="text-[10px] text-[#918ea0]">
            {mode === 'tip'
              ? 'Mẹo chỉ dùng practice mode. Nội dung text là đủ để xuất bản.'
              : 'Bài học chỉ dùng practice mode. Xuất bản yêu cầu đáp án cho mọi câu luyện tập.'}
          </span>
        </div>
      </Card>

      <Card
        title="Blocks"
        description={mode === 'tip' ? 'Nội dung mẹo: text, tip, vocab, media.' : 'Nội dung bài học: text, tip, vocab, media, exercise.'}
        actions={
          <AddButton
            label="Thêm block"
            onClick={() => {
              const id = `block-${form.blocks.length + 1}`;
              update({ blocks: [...form.blocks, newBlock('text', id)] });
            }}
          />
        }
      >
        {!form.blocks.length && <EmptyHint>Chưa có block nào.</EmptyHint>}

        {form.blocks.map((block, index) => (
          <div key={index} className="space-y-3 rounded-2xl border border-[#9382ff]/20 p-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <Row cols={3}>
                <Field label="Block ID">
                  <TextInput
                    value={block.id}
                    onChange={(id) => updateBlock(index, { ...block, id })}
                  />
                </Field>
                <Field label="Loại block">
                  <Select
                    value={block.type}
                    onChange={(type) => updateBlock(index, newBlock(type, block.id))}
                    options={[
                      { value: 'text', label: 'Text' },
                      { value: 'tip', label: 'Tip' },
                      { value: 'vocab', label: 'Vocab' },
                      { value: 'media', label: 'Media' },
                      ...(mode === 'lesson' ? [{ value: 'exercise' as const, label: 'Exercise' }] : []),
                    ]}
                  />
                </Field>
              </Row>
              <button
                type="button"
                onClick={() => update({ blocks: form.blocks.filter((_, i) => i !== index) })}
                className="mb-1 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-bold text-rose-300"
              >
                Xoá block
              </button>
            </div>

            {block.type === 'text' && (
              <LocalizedFields
                label="Nội dung (markdown)"
                value={block.body}
                onChange={(body) => updateBlock(index, { ...block, body })}
                rows={6}
              />
            )}

            {block.type === 'tip' && (
              <LocalizedFields
                label="Tip"
                value={block.body}
                onChange={(body) => updateBlock(index, { ...block, body })}
                rows={3}
              />
            )}

            {block.type === 'vocab' && (
              <LinesField
                label="Vocab entry IDs"
                values={block.entryIds}
                onChange={(entryIds) => updateBlock(index, { ...block, entryIds })}
              />
            )}

            {block.type === 'media' && (
              <StimulusEditor
                stimulus={block.stimulus}
                index={0}
                onChange={(stimulus) => updateBlock(index, { ...block, stimulus })}
                onRemove={() => updateBlock(index, { ...block, stimulus: { id: `${block.id}-stimulus`, type: 'image', url: '', alt: '' } })}
              />
            )}

            {block.type === 'exercise' && (
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#a8a6b7]">Stimuli</p>
                    <div className="flex flex-wrap gap-2">
                      <AddButton
                        label="Text"
                        onClick={() =>
                          updateBlock(index, {
                            ...block,
                            stimuli: [
                              ...(block.stimuli ?? []),
                              newStimulus('text', `${block.id}-stimulus-${(block.stimuli ?? []).length + 1}`),
                            ],
                          })
                        }
                      />
                      <AddButton
                        label="Audio"
                        onClick={() =>
                          updateBlock(index, {
                            ...block,
                            stimuli: [
                              ...(block.stimuli ?? []),
                              newStimulus('audio', `${block.id}-stimulus-${(block.stimuli ?? []).length + 1}`),
                            ],
                          })
                        }
                      />
                      <AddButton
                        label="Image"
                        onClick={() =>
                          updateBlock(index, {
                            ...block,
                            stimuli: [
                              ...(block.stimuli ?? []),
                              newStimulus('image', `${block.id}-stimulus-${(block.stimuli ?? []).length + 1}`),
                            ],
                          })
                        }
                      />
                    </div>
                  </div>
                  {!(block.stimuli ?? []).length && <EmptyHint>Chưa có stimulus.</EmptyHint>}
                  {(block.stimuli ?? []).map((stimulus, stimulusIndex) => (
                    <StimulusEditor
                      key={stimulusIndex}
                      stimulus={stimulus}
                      index={stimulusIndex}
                      onChange={(next) =>
                        updateBlock(index, {
                          ...block,
                          stimuli: (block.stimuli ?? []).map((current, i) =>
                            i === stimulusIndex ? next : current
                          ),
                        })
                      }
                      onRemove={() =>
                        updateBlock(index, {
                          ...block,
                          stimuli: (block.stimuli ?? []).filter((_, i) => i !== stimulusIndex),
                        })
                      }
                    />
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#a8a6b7]">Câu hỏi luyện tập</p>
                    <AddButton
                      label="Thêm câu hỏi"
                      onClick={() =>
                        updateBlock(index, {
                          ...block,
                          items: [
                            ...block.items,
                            newItem(`${block.id}-item-${block.items.length + 1}`, block.items.length + 1),
                          ],
                        })
                      }
                    />
                  </div>
                  {!block.items.length && <EmptyHint>Chưa có câu hỏi.</EmptyHint>}
                  {block.items.map((item, itemIndex) => (
                    <ItemEditor
                      key={itemIndex}
                      item={item}
                      index={itemIndex}
                      stimulusOptions={(block.stimuli ?? []).map((stimulus) => ({
                        value: stimulus.id,
                        label: stimulus.id,
                      }))}
                      poolOptions={[]}
                      onChange={(next) =>
                        updateBlock(index, {
                          ...block,
                          items: block.items.map((current, i) =>
                            i === itemIndex ? next : current
                          ),
                        })
                      }
                      onRemove={() =>
                        updateBlock(index, {
                          ...block,
                          items: block.items.filter((_, i) => i !== itemIndex),
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </Card>

      {mode !== 'tip' && targets.length > 0 && (
        <Card title="Đáp án" description="Đáp án cho các câu hỏi trong block exercise.">
          <KeysEditor
            targets={targets}
            keys={form.keys}
            rubricIds={Object.keys(form.rubrics)}
            stimulusOptions={stimulusOptions}
            onChange={(keys) => update({ keys })}
          />
        </Card>
      )}

      {mode !== 'tip' && audioStimuli.length > 0 && (
        <Card title="Transcripts" description="Lời thoại cho media / exercise audio.">
          <TranscriptsEditor
            stimuli={audioStimuli}
            transcripts={form.transcripts}
            onChange={(transcripts) => update({ transcripts })}
          />
        </Card>
      )}

      {mode !== 'tip' && targets.some((t) => t.type === 'writing' || t.type === 'speaking') && (
        <Card title="Rubrics" description="Tiêu chí chấm cho câu viết / nói.">
          <RubricsEditor rubrics={form.rubrics} onChange={(rubrics) => update({ rubrics })} />
        </Card>
      )}
    </div>
  );
}
