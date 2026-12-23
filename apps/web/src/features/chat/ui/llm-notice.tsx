import { Alert } from '@/shared/ui';
import type { LlmSelectionModel } from '../model/use-llm-selection';

export function LlmNotice({ llm }: { llm: LlmSelectionModel }) {
  const { provider, selection, state } = llm;
  if (!provider || !selection || !state || state === 'ready') return null;

  return (
    <div className="px-3 pb-2">
      <Alert>
        {state === 'missing-key' && (
          <>
            {provider.name} needs an API key. Set{' '}
            <code>{provider.apiKeyVariable}</code> in <code>apps/api/.env</code>{' '}
            (or in the root <code>.env</code> for Docker) and restart the API,
            or choose a local model.
          </>
        )}
        {state === 'offline' && provider.error}
        {state === 'not-installed' && (
          <>
            This model is not installed. Run{' '}
            <code>ollama pull {selection.model}</code>.
          </>
        )}
      </Alert>
    </div>
  );
}
