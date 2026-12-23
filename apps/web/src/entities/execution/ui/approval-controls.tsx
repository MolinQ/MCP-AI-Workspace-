import { useId, useState } from 'react';
import { ShieldQuestion } from 'lucide-react';
import type { ToolExecutionDto } from '@mcp-ai/shared';
import { Button, Checkbox } from '@/shared/ui';
import { useApproveExecution, useRejectExecution } from '../api/execution.queries';

export function ApprovalControls({ execution }: { execution: ToolExecutionDto }) {
  const [trust, setTrust] = useState(false);
  const trustId = useId();
  const approve = useApproveExecution();
  const reject = useRejectExecution();
  const isBusy = approve.isPending || reject.isPending;

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-warning/40 bg-warning-soft p-3">
      <p className="flex items-center gap-2 text-sm font-medium">
        <ShieldQuestion aria-hidden="true" className="size-4 text-warning" />
        Allow the assistant to run <code className="font-mono">{execution.toolName}</code>?
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={() => approve.mutate({ id: execution.id, trust })}
          isLoading={approve.isPending}
          disabled={isBusy}
        >
          Approve
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => reject.mutate(execution.id)}
          isLoading={reject.isPending}
          disabled={isBusy}
        >
          Reject
        </Button>
        <label
          htmlFor={trustId}
          className="ml-1 inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"
        >
          <Checkbox
            id={trustId}
            checked={trust}
            onChange={(event) => setTrust(event.target.checked)}
          />
          Always allow this tool
        </label>
      </div>
    </div>
  );
}
