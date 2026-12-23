import { useId } from 'react';
import type { ToolDto, ToolPolicy } from '@mcp-ai/shared';
import { Badge, Select, type BadgeTone } from '@/shared/ui';
import { useSetToolPolicy } from '../api/tool.queries';

export const policyMeta: Record<ToolPolicy, { label: string; tone: BadgeTone; hint: string }> = {
  ask: { label: 'Ask', tone: 'neutral', hint: 'Requires approval before each AI call' },
  trusted: { label: 'Trusted', tone: 'success', hint: 'AI runs it without asking' },
  blocked: { label: 'Blocked', tone: 'danger', hint: 'Hidden from the AI' },
};

export function PolicyBadge({ policy }: { policy: ToolPolicy }) {
  const meta = policyMeta[policy];
  return (
    <Badge tone={meta.tone} title={meta.hint}>
      {meta.label}
    </Badge>
  );
}

export function PolicySelect({ tool }: { tool: ToolDto }) {
  const id = useId();
  const setPolicy = useSetToolPolicy();

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium">
        AI permission
      </label>
      <Select
        id={id}
        className="h-8 text-xs"
        value={tool.policy}
        disabled={setPolicy.isPending}
        onChange={(event) =>
          setPolicy.mutate({
            serverId: tool.serverId,
            toolName: tool.name,
            policy: event.target.value as ToolPolicy,
          })
        }
      >
        {(Object.keys(policyMeta) as ToolPolicy[]).map((policy) => (
          <option key={policy} value={policy}>
            {policyMeta[policy].label} — {policyMeta[policy].hint}
          </option>
        ))}
      </Select>
    </div>
  );
}
