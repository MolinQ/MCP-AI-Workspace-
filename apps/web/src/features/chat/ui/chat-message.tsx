import { memo } from 'react';
import { Bot, LoaderCircle, RotateCcw, User } from 'lucide-react';
import type { MessageDto, RunDto, ToolExecutionDto } from '@mcp-ai/shared';
import { ExecutionCard } from '@/entities/execution';
import { MarkdownView, ResultView } from '@/entities/result';
import { formatTime } from '@/shared/lib/format';
import { useStreamingText } from '@/shared/model/realtime.store';
import { useWorkspaceUi } from '@/shared/model/workspace-ui.store';
import { Alert, Badge, Button } from '@/shared/ui';
import type { ChatItem, ToolCallView } from '../model/build-chat-items';

function Avatar({ kind }: { kind: 'user' | 'assistant' }) {
  const Icon = kind === 'user' ? User : Bot;
  return (
    <span
      aria-hidden="true"
      className={
        kind === 'user'
          ? 'grid size-7 shrink-0 place-items-center rounded-full bg-surface-muted text-muted-foreground'
          : 'grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground'
      }
    >
      <Icon className="size-3.5" />
    </span>
  );
}

function UserMessage({ message }: { message: MessageDto }) {
  return (
    <div className="flex flex-row-reverse gap-2.5">
      <Avatar kind="user" />
      <div className="flex max-w-[85%] flex-col items-end gap-1">
        <div className="rounded-2xl rounded-tr-sm bg-primary/10 px-3.5 py-2 text-sm break-words whitespace-pre-wrap">
          {message.content}
        </div>
        <time dateTime={message.createdAt} className="text-[11px] text-muted-foreground">
          {formatTime(message.createdAt)}
        </time>
      </div>
    </div>
  );
}

function ToolCallBlock({ view }: { view: ToolCallView }) {
  const inspect = useWorkspaceUi((state) => state.inspect);
  const selection = useWorkspaceUi((state) => state.selection);
  const latest: ToolExecutionDto | undefined = view.executions.at(-1);

  if (!latest) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
        <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
        Preparing <code className="font-mono">{view.call.toolName}</code>
      </div>
    );
  }

  return (
    <ExecutionCard
      execution={latest}
      isSelected={selection?.type === 'execution' && selection.executionId === latest.id}
      onInspect={(execution) =>
        inspect({
          type: 'execution',
          executionId: execution.id,
          conversationId: execution.conversationId,
        })
      }
    >
      {latest.status === 'succeeded' && latest.result && (
        <details className="group">
          <summary className="cursor-pointer text-xs text-primary select-none hover:underline">
            Show result
          </summary>
          <div className="mt-2">
            <ResultView result={latest.result} name={`${latest.toolName}-result`} />
          </div>
        </details>
      )}
    </ExecutionCard>
  );
}

function AssistantMessage({ message, toolCalls }: { message: MessageDto; toolCalls: ToolCallView[] }) {
  const streamingText = useStreamingText(message.id);
  const isStreaming = message.status === 'streaming';
  const text = isStreaming && streamingText !== null ? streamingText : message.content;

  return (
    <div className="flex gap-2.5">
      <Avatar kind="assistant" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {text ? (
          <MarkdownView text={text} className={isStreaming ? 'streaming-cursor' : undefined} />
        ) : (
          isStreaming && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
              Thinking…
            </p>
          )
        )}
        {message.status === 'interrupted' && (
          <Badge tone="warning" className="w-fit">
            Response interrupted
          </Badge>
        )}
        {toolCalls.map((view) => (
          <ToolCallBlock key={view.call.id} view={view} />
        ))}
      </div>
    </div>
  );
}

const noticeCopy: Partial<Record<RunDto['status'], { tone: 'danger' | 'info'; title: string }>> = {
  failed: { tone: 'danger', title: 'The assistant run failed' },
  cancelled: { tone: 'info', title: 'Stopped by you' },
  interrupted: { tone: 'info', title: 'The run was interrupted' },
};

function RunNotice({
  run,
  canRetry,
  onRetry,
}: {
  run: RunDto;
  canRetry: boolean;
  onRetry: (runId: string) => void;
}) {
  const copy = noticeCopy[run.status];
  if (!copy) return null;
  return (
    <Alert tone={copy.tone} className="ml-9">
      <div className="flex flex-col gap-2">
        <p className="font-medium">{copy.title}</p>
        {run.error && run.status !== 'cancelled' && (
          <p className="text-xs break-words whitespace-pre-wrap opacity-90">{run.error}</p>
        )}
        {canRetry && (
          <Button size="sm" variant="secondary" className="w-fit" onClick={() => onRetry(run.id)}>
            <RotateCcw aria-hidden="true" className="size-3.5" />
            {run.status === 'interrupted' ? 'Resume' : 'Retry'}
          </Button>
        )}
      </div>
    </Alert>
  );
}

interface ChatMessageProps {
  item: ChatItem;
  canRetry: boolean;
  onRetry: (runId: string) => void;
}

export const ChatMessage = memo(function ChatMessage({ item, canRetry, onRetry }: ChatMessageProps) {
  switch (item.kind) {
    case 'user':
      return <UserMessage message={item.message} />;
    case 'assistant':
      return <AssistantMessage message={item.message} toolCalls={item.toolCalls} />;
    default:
      return <RunNotice run={item.run} canRetry={canRetry} onRetry={onRetry} />;
  }
});
