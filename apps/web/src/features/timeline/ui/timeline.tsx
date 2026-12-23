import { memo, useMemo, type ReactNode } from 'react';
import {
  Bot,
  CircleCheck,
  CircleSlash,
  CircleX,
  Flag,
  GitCommitVertical,
  MessageSquare,
  ShieldCheck,
  ShieldQuestion,
  ShieldX,
  Wrench,
} from 'lucide-react';
import type { ConversationDetailDto, RunStatus } from '@mcp-ai/shared';
import { ExecutionDuration, ExecutionStatusBadge } from '@/entities/execution';
import { cn } from '@/shared/lib/cn';
import { formatDuration, formatTime } from '@/shared/lib/format';
import { useWorkspaceUi } from '@/shared/model/workspace-ui.store';
import { Badge, EmptyState, type BadgeTone } from '@/shared/ui';
import { buildTimeline, type TimelineStep } from '../model/build-timeline';

const runStatusMeta: Record<RunStatus, { label: string; tone: BadgeTone }> = {
  running: { label: 'Running', tone: 'primary' },
  awaiting_approval: { label: 'Awaiting approval', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  interrupted: { label: 'Interrupted', tone: 'warning' },
};

function StepShell({
  icon,
  iconClass,
  title,
  at,
  children,
  onClick,
  selected,
}: {
  icon: ReactNode;
  iconClass?: string;
  title: ReactNode;
  at: string;
  children?: ReactNode;
  onClick?: () => void;
  selected?: boolean;
}) {
  const body = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'relative z-10 grid size-6 shrink-0 place-items-center rounded-full border border-border bg-surface',
          iconClass,
        )}
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1 pb-4">
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-xs font-medium">{title}</span>
          <time dateTime={at} className="shrink-0 font-mono text-[10px] text-muted-foreground">
            {formatTime(at)}
          </time>
        </div>
        {children}
      </div>
    </>
  );

  return (
    <li className="relative flex gap-2.5 before:absolute before:top-6 before:bottom-0 before:left-3 before:w-px before:bg-border last:before:hidden">
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          aria-pressed={selected}
          className="flex w-full cursor-pointer gap-2.5 rounded-md text-left hover:bg-surface-hover aria-pressed:bg-primary/10"
        >
          {body}
        </button>
      ) : (
        body
      )}
    </li>
  );
}

const Step = memo(function Step({ step }: { step: TimelineStep }) {
  const inspect = useWorkspaceUi((state) => state.inspect);
  const selection = useWorkspaceUi((state) => state.selection);

  switch (step.kind) {
    case 'user':
      return (
        <StepShell icon={<MessageSquare className="size-3" />} title="User request" at={step.at}>
          <p className="line-clamp-3 text-xs text-muted-foreground">{step.text}</p>
        </StepShell>
      );
    case 'assistant':
      return (
        <StepShell
          icon={<Bot className="size-3" />}
          iconClass="bg-primary text-primary-foreground border-primary"
          title={step.toolCount > 0 ? `AI selected ${step.toolCount} tool${step.toolCount > 1 ? 's' : ''}` : 'AI response'}
          at={step.at}
        >
          {step.text && <p className="line-clamp-3 text-xs text-muted-foreground">{step.text}</p>}
          {step.status !== 'complete' && (
            <Badge tone={step.status === 'streaming' ? 'primary' : 'warning'} className="w-fit">
              {step.status}
            </Badge>
          )}
        </StepShell>
      );
    case 'approval': {
      const { approval, toolName } = step.execution;
      const meta =
        approval === 'approved'
          ? { icon: <ShieldCheck className="size-3" />, cls: 'text-success', title: `Approved ${toolName}` }
          : approval === 'rejected'
            ? { icon: <ShieldX className="size-3" />, cls: 'text-danger', title: `Rejected ${toolName}` }
            : { icon: <ShieldQuestion className="size-3" />, cls: 'text-warning', title: `Approval requested for ${toolName}` };
      return <StepShell icon={meta.icon} iconClass={meta.cls} title={meta.title} at={step.at} />;
    }
    case 'tool': {
      const { execution } = step;
      return (
        <StepShell
          icon={<Wrench className="size-3" />}
          title={
            <span className="font-mono">
              {execution.serverName}.{execution.toolName}()
            </span>
          }
          at={step.at}
          selected={selection?.type === 'execution' && selection.executionId === execution.id}
          onClick={() =>
            inspect({ type: 'execution', executionId: execution.id, conversationId: execution.conversationId })
          }
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <ExecutionStatusBadge status={execution.status} />
            <ExecutionDuration execution={execution} />
            {execution.attempt > 1 && <Badge>retry #{execution.attempt - 1}</Badge>}
            {execution.approval === 'trusted' && <Badge tone="success">trusted</Badge>}
          </div>
          <code className="truncate font-mono text-[11px] text-muted-foreground">
            {JSON.stringify(execution.arguments)}
          </code>
          {execution.error && (
            <p className="line-clamp-2 text-[11px] text-danger">{execution.error}</p>
          )}
        </StepShell>
      );
    }
    default: {
      const meta = runStatusMeta[step.run.status];
      const Icon =
        step.run.status === 'completed' ? CircleCheck : step.run.status === 'failed' ? CircleX : CircleSlash;
      return (
        <StepShell
          icon={<Icon className="size-3" />}
          iconClass={cn(step.run.status === 'completed' && 'text-success', step.run.status === 'failed' && 'text-danger')}
          title={`Run ${meta.label.toLowerCase()}`}
          at={step.at}
        >
          <span className="text-[11px] text-muted-foreground">
            Total {formatDuration(step.run.durationMs)}
          </span>
          {step.run.error && <p className="line-clamp-3 text-[11px] text-danger">{step.run.error}</p>}
        </StepShell>
      );
    }
  }
});

export function Timeline({ detail }: { detail: ConversationDetailDto | undefined }) {
  const runs = useMemo(() => (detail ? buildTimeline(detail) : []), [detail]);

  if (runs.length === 0) {
    return (
      <EmptyState
        icon={GitCommitVertical}
        title="No activity yet"
        description="Requests, AI responses, approvals and tool calls of this conversation appear here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 p-3">
      {runs.map((group) => (
        <section key={group.key} aria-label={group.run ? `Run ${group.number}` : 'Earlier activity'}>
          {group.run && (
            <header className="mb-2 flex items-center gap-2">
              <Flag aria-hidden="true" className="size-3.5 text-muted-foreground" />
              <h3 className="text-xs font-semibold">Run {group.number}</h3>
              <Badge tone={runStatusMeta[group.run.status].tone}>
                {runStatusMeta[group.run.status].label}
              </Badge>
              <span className="ml-auto font-mono text-[10px] text-muted-foreground">{group.run.model}</span>
            </header>
          )}
          <ol className="flex flex-col">
            {group.steps.map((step) => (
              <Step key={step.id} step={step} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
