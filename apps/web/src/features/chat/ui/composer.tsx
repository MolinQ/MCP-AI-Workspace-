import { useId, type KeyboardEvent } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import { Button } from '@/shared/ui';
import { useComposer } from '../model/use-composer';

interface ComposerProps {
  conversationId: string;
  isBusy: boolean;
  isStopping: boolean;
  canSend: boolean;
  onSend: (content: string) => Promise<unknown>;
  onStop: () => void;
}

export function Composer({
  conversationId,
  isBusy,
  isStopping,
  canSend,
  onSend,
  onStop,
}: ComposerProps) {
  const id = useId();
  const { text, setText, submit, isSending, maxLength } = useComposer(
    conversationId,
    onSend,
    canSend,
  );

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (!isBusy) void submit();
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="border-t border-border bg-surface p-3"
    >
      <label htmlFor={id} className="sr-only">
        Message the assistant
      </label>
      <div className="flex items-end gap-2 rounded-xl border border-border bg-background p-2 focus-within:border-primary focus-within:ring-3 focus-within:ring-ring">
        <textarea
          id={id}
          value={text}
          maxLength={maxLength}
          rows={1}
          placeholder="Ask the assistant to use your MCP tools…"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          enterKeyHint="send"
          className="max-h-48 min-h-9 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-sm [field-sizing:content] placeholder:text-muted-foreground focus:outline-none"
        />
        {isBusy ? (
          <Button
            variant="secondary"
            size="icon"
            onClick={onStop}
            isLoading={isStopping}
            className="size-9"
          >
            {!isStopping && <Square aria-hidden="true" className="size-3.5 fill-current" />}
            <span className="sr-only">Stop the assistant</span>
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            className="size-9"
            disabled={!text.trim() || !canSend}
            isLoading={isSending}
          >
            {!isSending && <ArrowUp aria-hidden="true" className="size-4" />}
            <span className="sr-only">Send message</span>
          </Button>
        )}
      </div>
      <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">
        Enter to send · Shift+Enter for a new line · drafts are saved automatically
      </p>
    </form>
  );
}
