import { useEffect, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { ChatItem } from '../model/build-chat-items';
import { ChatMessage } from './chat-message';

const BOTTOM_THRESHOLD_PX = 120;

interface MessageListProps {
  items: ChatItem[];
  canRetry: boolean;
  onRetry: (runId: string) => void;
}

export function MessageList({ items, canRetry, onRetry }: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pinnedToBottom = useRef(true);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 120,
    overscan: 6,
    getItemKey: (index) => items[index]?.id ?? index,
  });

  const totalSize = virtualizer.getTotalSize();
  const lastId = items.at(-1)?.id;

  useEffect(() => {
    pinnedToBottom.current = true;
  }, [lastId]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element && pinnedToBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [totalSize, lastId]);

  return (
    <div
      ref={scrollRef}
      role="log"
      aria-label="Conversation"
      aria-live="off"
      onScroll={(event) => {
        const element = event.currentTarget;
        pinnedToBottom.current =
          element.scrollHeight - element.scrollTop - element.clientHeight < BOTTOM_THRESHOLD_PX;
      }}
      className="min-h-0 flex-1 overflow-y-auto"
    >
      <div className="relative mx-auto w-full max-w-3xl" style={{ height: totalSize }}>
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const item = items[virtualItem.index];
          if (!item) return null;
          return (
            <div
              key={virtualItem.key}
              data-index={virtualItem.index}
              ref={virtualizer.measureElement}
              className="absolute inset-x-0 top-0 px-4 py-2.5"
              style={{ transform: `translateY(${virtualItem.start}px)` }}
            >
              <ChatMessage item={item} canRetry={canRetry} onRetry={onRetry} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
