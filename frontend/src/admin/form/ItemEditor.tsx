import type { ChoiceOption, ExamItem, ItemType } from '@tiengduc/api-contracts';
import {
  AddButton,
  Field,
  LinesField,
  NumberInput,
  RemoveButton,
  Row,
  Select,
  TextArea,
  TextInput,
} from './controls';

const ITEM_TYPES: { value: ItemType; label: string }[] = [
  { value: 'multiple-choice', label: 'Trắc nghiệm' },
  { value: 'true-false', label: 'Đúng / Sai' },
  { value: 'matching', label: 'Nối (matching)' },
  { value: 'fill-in', label: 'Điền từ' },
  { value: 'writing', label: 'Viết' },
  { value: 'speaking', label: 'Nói' },
];

function defaultOption(index: number): ChoiceOption {
  const label = String.fromCharCode(97 + index);
  return { id: label, label: label.toUpperCase(), text: '' };
}

export function ItemEditor({
  item,
  index,
  stimulusOptions,
  poolOptions,
  onChange,
  onRemove,
}: {
  item: ExamItem;
  index: number;
  stimulusOptions: { value: string; label: string }[];
  poolOptions: string[];
  onChange: (item: ExamItem) => void;
  onRemove: () => void;
}) {
  const changeType = (type: ItemType) => {
    const base = {
      id: item.id,
      number: item.number,
      prompt: item.prompt,
      points: item.points,
      ...(item.stimulusId ? { stimulusId: item.stimulusId } : {}),
    };

    switch (type) {
      case 'multiple-choice':
        onChange({ ...base, type, options: [defaultOption(0), defaultOption(1)] });
        break;
      case 'true-false':
        onChange({ ...base, type });
        break;
      case 'matching':
        onChange({ ...base, type, poolId: poolOptions[0] ?? '' });
        break;
      case 'fill-in':
        onChange({ ...base, type });
        break;
      case 'writing':
        onChange({ ...base, type, taskKind: '', minWords: 0, maxWords: 0, contentPoints: [] });
        break;
      case 'speaking':
        onChange({ ...base, type, taskKind: '', prepSeconds: 0, responseSeconds: 0 });
        break;
    }
  };

  const updateOption = (optionIndex: number, patch: Partial<ChoiceOption>) => {
    if (item.type !== 'multiple-choice') return;
    onChange({
      ...item,
      options: item.options.map((option, i) => (i === optionIndex ? { ...option, ...patch } : option)),
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-[#9382ff]/20 bg-[#060317]/60 p-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#9382ff]">
          Câu hỏi #{index + 1}
        </p>
        <RemoveButton label="Xoá câu hỏi" onClick={onRemove} />
      </div>

      <Row cols={4}>
        <Field label="ID">
          <TextInput value={item.id} onChange={(id) => onChange({ ...item, id })} />
        </Field>
        <Field label="Số thứ tự">
          <NumberInput value={item.number} min={1} onChange={(number) => onChange({ ...item, number })} />
        </Field>
        <Field label="Điểm">
          <NumberInput value={item.points} onChange={(points) => onChange({ ...item, points })} />
        </Field>
        <Field label="Loại câu">
          <Select value={item.type} onChange={changeType} options={ITEM_TYPES} />
        </Field>
      </Row>

      <Row>
        <Field label="Câu hỏi / đề bài">
          <TextArea
            value={item.prompt}
            rows={2}
            onChange={(prompt) => onChange({ ...item, prompt })}
          />
        </Field>
        <Field label="Stimulus (tuỳ chọn)" hint="Chọn đoạn văn / audio / ảnh liên quan.">
          <Select
            value={item.stimulusId ?? ''}
            onChange={(stimulusId) =>
              onChange({ ...item, ...(stimulusId ? { stimulusId } : { stimulusId: undefined }) })
            }
            options={stimulusOptions}
            allowEmpty
          />
        </Field>
      </Row>

      {item.type === 'multiple-choice' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#a8a6b7]">Lựa chọn</p>
            <AddButton
              label="Thêm lựa chọn"
              onClick={() =>
                onChange({
                  ...item,
                  options: [...item.options, defaultOption(item.options.length)],
                })
              }
            />
          </div>
          {item.options.map((option, optionIndex) => (
            <div key={optionIndex} className="grid gap-2 sm:grid-cols-[90px_90px_1fr_auto]">
              <TextInput
                value={option.id}
                onChange={(id) => updateOption(optionIndex, { id })}
              />
              <TextInput
                value={option.label}
                onChange={(label) => updateOption(optionIndex, { label })}
              />
              <TextInput
                value={option.text}
                placeholder="Nội dung lựa chọn"
                onChange={(text) => updateOption(optionIndex, { text })}
              />
              <RemoveButton
                label="Xoá"
                onClick={() =>
                  onChange({
                    ...item,
                    options: item.options.filter((_, i) => i !== optionIndex),
                  })
                }
              />
            </div>
          ))}
          {!item.options.length && (
            <p className="text-[11px] text-amber-300">Cần ít nhất một lựa chọn.</p>
          )}
        </div>
      )}

      {item.type === 'true-false' && (
        <p className="text-[11px] text-[#918ea0]">
          Đáp án được chọn ở mục <strong>Đáp án</strong> (true / false).
        </p>
      )}

      {item.type === 'matching' && (
        <Field
          label="Option pool ID"
          hint="Khai báo pool ở phần Phần thi → Option pools, rồi chọn ở đây."
        >
          {poolOptions.length ? (
            <Select
              value={item.poolId}
              onChange={(poolId) => onChange({ ...item, poolId })}
              options={poolOptions.map((pool) => ({ value: pool, label: pool }))}
            />
          ) : (
            <TextInput value={item.poolId} onChange={(poolId) => onChange({ ...item, poolId })} />
          )}
        </Field>
      )}

      {item.type === 'fill-in' && (
        <Field label="Placeholder (tuỳ chọn)">
          <TextInput
            value={item.placeholder ?? ''}
            onChange={(placeholder) =>
              onChange({ ...item, ...(placeholder ? { placeholder } : { placeholder: undefined }) })
            }
          />
        </Field>
      )}

      {item.type === 'writing' && (
        <>
          <Row cols={3}>
            <Field label="Task kind">
              <TextInput value={item.taskKind} onChange={(taskKind) => onChange({ ...item, taskKind })} />
            </Field>
            <Field label="Số từ tối thiểu">
              <NumberInput value={item.minWords} onChange={(minWords) => onChange({ ...item, minWords })} />
            </Field>
            <Field label="Số từ tối đa">
              <NumberInput value={item.maxWords} onChange={(maxWords) => onChange({ ...item, maxWords })} />
            </Field>
          </Row>
          <LinesField
            label="Content points"
            values={item.contentPoints}
            onChange={(contentPoints) => onChange({ ...item, contentPoints })}
          />
        </>
      )}

      {item.type === 'speaking' && (
        <Row cols={3}>
          <Field label="Task kind">
            <TextInput value={item.taskKind} onChange={(taskKind) => onChange({ ...item, taskKind })} />
          </Field>
          <Field label="Chuẩn bị (giây)">
            <NumberInput
              value={item.prepSeconds}
              onChange={(prepSeconds) => onChange({ ...item, prepSeconds })}
            />
          </Field>
          <Field label="Trả lời (giây)">
            <NumberInput
              value={item.responseSeconds}
              onChange={(responseSeconds) => onChange({ ...item, responseSeconds })}
            />
          </Field>
        </Row>
      )}
    </div>
  );
}
