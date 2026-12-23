import { useId } from 'react';
import { Badge, Select, type BadgeTone } from '@/shared/ui';
import {
  fromOptionValue,
  toOptionValue,
  withSelectedModel,
  type LlmState,
} from '../model/llm-options';
import type { LlmSelectionModel } from '../model/use-llm-selection';

const STATE_BADGES: Record<LlmState, { tone: BadgeTone; label: string }> = {
  ready: { tone: 'success', label: 'Ready' },
  'missing-key': { tone: 'warning', label: 'No API key' },
  offline: { tone: 'danger', label: 'Offline' },
  'not-installed': { tone: 'warning', label: 'Not installed' },
};

export function LlmSelector({ llm }: { llm: LlmSelectionModel }) {
  const id = useId();
  const { providers, selection, provider, state, error, select } = llm;
  const badge = state && STATE_BADGES[state];

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <label htmlFor={id} className="sr-only">
        AI model
      </label>
      <Select
        id={id}
        name="llm-model"
        className="h-8 w-64 max-w-full text-xs"
        value={selection ? toOptionValue(selection) : ''}
        onChange={(event) => {
          const next = fromOptionValue(event.target.value);
          if (next) select(next);
        }}
      >
        {providers.length === 0 && (
          <option value={selection ? toOptionValue(selection) : ''}>
            {selection?.model ?? 'Loading models…'}
          </option>
        )}
        {providers.map((item) => (
          <optgroup
            key={item.id}
            label={item.configured ? item.name : `${item.name} (no API key)`}
          >
            {withSelectedModel(item, selection).map((model) => (
              <option
                key={model.id}
                value={toOptionValue({ provider: item.id, model: model.id })}
              >
                {model.id}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
      {badge && (
        <Badge tone={badge.tone} title={provider?.error ?? provider?.baseUrl}>
          {badge.label}
        </Badge>
      )}
      {!badge && error && (
        <Badge tone="danger" title={error.message}>
          Models unavailable
        </Badge>
      )}
    </div>
  );
}
