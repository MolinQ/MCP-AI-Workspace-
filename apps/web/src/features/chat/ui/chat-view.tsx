import { useEffect, useRef, useState } from 'react';
import { MessageSquareDashed, ShieldAlert } from 'lucide-react';
import type { MessageDto } from '@mcp-ai/shared';
import { Alert, Badge, EmptyState, Spinner } from '@/shared/ui';
import { useChat } from '../model/use-chat';
import { Composer } from './composer';
import { LlmNotice } from './llm-notice';
import { LlmSelector } from './llm-selector';
import { MessageList } from './message-list';

const SUGGESTIONS = [
  'Show my high priority tasks',
  'What is the weather in Berlin?',
  'Generate a short report about MCP',
  'Read notes.md from the sandbox',
];

function useCompletionAnnouncement(messages: MessageDto[] | undefined) {
  const [announcement, setAnnouncement] = useState('');
  const announced = useRef<string | null>(null);
  const last = messages?.filter((message) => message.role === 'assistant').at(-1);

  useEffect(() => {
    if (!last || last.status !== 'complete' || !last.content) return;
    if (announced.current === null) {
      announced.current = last.id;
      return;
    }
    if (announced.current === last.id) return;
    announced.current = last.id;
    setAnnouncement(`Assistant: ${last.content.slice(0, 280)}`);
  }, [last]);

  return announcement;
}

export function ChatView({ conversationId }: { conversationId: string }) {
  const chat = useChat(conversationId);
  const announcement = useCompletionAnnouncement(chat.detail.data?.messages);
  const title = chat.detail.data?.conversation.title ?? 'Conversation';

  return (
    <section aria-label="Chat" className="flex h-full flex-col">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h2>
        {chat.activeRun?.status === 'awaiting_approval' && (
          <Badge tone="warning">
            <ShieldAlert aria-hidden="true" className="size-3" />
            Waiting for your approval
          </Badge>
        )}
        {chat.activeRun?.status === 'running' && <Badge tone="primary">Working…</Badge>}
        <LlmSelector llm={chat.llm} />
      </header>

      {chat.detail.isPending && <Spinner className="m-auto size-6" label="Loading conversation" />}
      {chat.detail.isError && (
        <div className="p-4">
          <Alert tone="danger">Could not load this conversation: {chat.detail.error.message}</Alert>
        </div>
      )}

      {chat.detail.isSuccess &&
        (chat.items.length === 0 ? (
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto">
            <EmptyState
              icon={MessageSquareDashed}
              title="Start the conversation"
              description="The assistant can call tools from your connected MCP servers. Every call waits for your approval unless the tool is trusted."
              action={
                <div className="flex max-w-md flex-wrap justify-center gap-1.5">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={chat.isBusy || !chat.llm.canSend}
                      onClick={() => void chat.sendMessage(suggestion)}
                      className="cursor-pointer rounded-full border border-border px-3 py-1.5 text-xs hover:border-primary hover:text-primary disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              }
            />
          </div>
        ) : (
          <MessageList items={chat.items} canRetry={!chat.isBusy && chat.llm.canSend} onRetry={chat.retryRun} />
        ))}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <LlmNotice llm={chat.llm} />

      <Composer
        key={conversationId}
        conversationId={conversationId}
        isBusy={chat.isBusy}
        isStopping={chat.isStopping}
        canSend={chat.llm.canSend}
        onSend={chat.sendMessage}
        onStop={chat.stop}
      />
    </section>
  );
}
