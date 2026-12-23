import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ToolExecutionDto } from '@mcp-ai/shared';
import { upsertExecution } from '@/shared/api/cache-updaters';
import { queryKeys } from '@/shared/api/query-keys';
import { executionService } from './execution.service';

function useExecutionMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<ToolExecutionDto>,
  failureMessage: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (execution) => upsertExecution(queryClient, execution),
    onError: (error) =>
      toast.error(failureMessage, { description: (error as Error).message }),
  });
}

export function useManualExecutions() {
  return useQuery({
    queryKey: queryKeys.manualExecutions,
    queryFn: ({ signal }) => executionService.listManual(signal),
  });
}

export function useRunTool() {
  return useExecutionMutation(
    (variables: {
      serverId: string;
      toolName: string;
      args: Record<string, unknown>;
    }) =>
      executionService.runTool(
        variables.serverId,
        variables.toolName,
        variables.args,
      ),
    'Could not run the tool',
  );
}

export function useApproveExecution() {
  return useExecutionMutation(
    (variables: { id: string; trust: boolean }) =>
      executionService.approve(variables.id, variables.trust),
    'Could not approve the tool call',
  );
}

export function useRejectExecution() {
  return useExecutionMutation(
    (id: string) => executionService.reject(id),
    'Could not reject the tool call',
  );
}

export function useCancelExecution() {
  return useExecutionMutation(
    (id: string) => executionService.cancel(id),
    'Could not cancel the execution',
  );
}

export function useRetryExecution() {
  return useExecutionMutation(
    (id: string) => executionService.retry(id),
    'Could not retry the execution',
  );
}
