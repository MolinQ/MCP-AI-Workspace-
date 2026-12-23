import type { ExecutionStatus } from '@mcp-ai/shared';
import { Badge } from '@/shared/ui';
import { executionStatusMeta } from '../model/execution-status';

export function ExecutionStatusBadge({ status }: { status: ExecutionStatus }) {
  const meta = executionStatusMeta[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
