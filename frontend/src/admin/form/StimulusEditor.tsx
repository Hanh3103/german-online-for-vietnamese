import type { Stimulus } from '@tiengduc/api-contracts';
import {
  Field,
  LinesField,
  NumberInput,
  RemoveButton,
  Row,
  Select,
  TextArea,
  TextInput,
} from './controls';

export function StimulusEditor({
  stimulus,
  index,
  onChange,
  onRemove,
}: {
  stimulus: Stimulus;
  index: number;
  onChange: (stimulus: Stimulus) => void;
  onRemove: () => void;
}) {
  const changeType = (type: Stimulus['type']) => {
    const id = stimulus.id || `stimulus-${index + 1}`;
    if (type === 'text') {
      onChange({ id, type: 'text', body: '', format: 'plain' });
    } else if (type === 'audio') {
      onChange({ id, type: 'audio', url: '', durationSeconds: 0, maxPlays: 1 });
    } else {
      onChange({ id, type: 'image', url: '', alt: '' });
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-[#9382ff]/20 bg-[#060317]/60 p-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#9382ff]">
          Stimulus #{index + 1}
        </p>
        <RemoveButton label="Xoá stimulus" onClick={onRemove} />
      </div>

      <Row cols={3}>
        <Field label="ID">
          <TextInput value={stimulus.id} onChange={(id) => onChange({ ...stimulus, id })} />
        </Field>
        <Field label="Loại">
          <Select
            value={stimulus.type}
            onChange={changeType}
            options={[
              { value: 'text', label: 'Văn bản' },
              { value: 'audio', label: 'Audio' },
              { value: 'image', label: 'Hình ảnh' },
            ]}
          />
        </Field>
        {stimulus.type === 'text' && (
          <Field label="Định dạng">
            <Select
              value={stimulus.format}
              onChange={(format) => onChange({ ...stimulus, format })}
              options={[
                { value: 'plain', label: 'Plain' },
                { value: 'markdown', label: 'Markdown' },
              ]}
            />
          </Field>
        )}
      </Row>

      {stimulus.type === 'text' && (
        <>
          <Field label="Tiêu đề (tuỳ chọn)">
            <TextInput
              value={stimulus.title ?? ''}
              onChange={(title) =>
                onChange({ ...stimulus, ...(title ? { title } : { title: undefined }) })
              }
            />
          </Field>
          <Field label="Nội dung">
            <TextArea
              value={stimulus.body}
              rows={8}
              onChange={(body) => onChange({ ...stimulus, body })}
            />
          </Field>
          <LinesField
            label="Vocab IDs (tuỳ chọn)"
            values={stimulus.vocabIds ?? []}
            onChange={(vocabIds) => onChange({ ...stimulus, vocabIds })}
            rows={2}
          />
        </>
      )}

      {stimulus.type === 'audio' && (
        <Row cols={3}>
          <Field label="URL / Storage path">
            <TextInput value={stimulus.url} onChange={(url) => onChange({ ...stimulus, url })} />
          </Field>
          <Field label="Thời lượng (giây)">
            <NumberInput
              value={stimulus.durationSeconds}
              onChange={(durationSeconds) => onChange({ ...stimulus, durationSeconds })}
            />
          </Field>
          <Field label="Số lần nghe tối đa">
            <NumberInput
              value={stimulus.maxPlays}
              min={1}
              onChange={(maxPlays) => onChange({ ...stimulus, maxPlays })}
            />
          </Field>
        </Row>
      )}

      {stimulus.type === 'image' && (
        <Row>
          <Field label="URL">
            <TextInput value={stimulus.url} onChange={(url) => onChange({ ...stimulus, url })} />
          </Field>
          <Field label="Alt text">
            <TextInput value={stimulus.alt} onChange={(alt) => onChange({ ...stimulus, alt })} />
          </Field>
        </Row>
      )}
    </div>
  );
}
