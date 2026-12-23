import type { WorkspaceEvent } from '@mcp-ai/shared';
import { parseSseBuffer } from './sse-parser';

export type StreamStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

const MAX_BACKOFF_MS = 15_000;

interface EventStreamOptions {
  url: string;
  refreshSession: () => Promise<boolean>;
  onEvent: (event: WorkspaceEvent) => void;
  onStatus: (status: StreamStatus) => void;
  onReconnect: () => void;
}

export class EventStreamClient {
  private readonly options: EventStreamOptions;
  private controller: AbortController | null = null;
  private stopped = true;
  private hasConnected = false;

  constructor(options: EventStreamOptions) {
    this.options = options;
  }

  start() {
    if (!this.stopped) return;
    this.stopped = false;
    void this.loop();
  }

  stop() {
    this.stopped = true;
    this.controller?.abort();
    this.options.onStatus('closed');
  }

  private async loop() {
    let attempt = 0;
    while (!this.stopped) {
      this.options.onStatus(this.hasConnected ? 'reconnecting' : 'connecting');
      this.controller = new AbortController();

      try {
        const response = await fetch(this.options.url, {
          credentials: 'include',
          headers: { Accept: 'text/event-stream' },
          signal: this.controller.signal,
        });

        if (response.status === 401) {
          if (await this.options.refreshSession()) continue;
          this.options.onStatus('closed');
          this.stopped = true;
          return;
        }
        if (!response.ok || !response.body) {
          throw new Error(`Event stream failed with ${response.status}`);
        }

        attempt = 0;
        this.options.onStatus('open');
        if (this.hasConnected) this.options.onReconnect();
        this.hasConnected = true;
        await this.read(response.body);
      } catch {
        if (this.stopped) return;
      }

      attempt += 1;
      const delay = Math.min(500 * 2 ** attempt, MAX_BACKOFF_MS);
      this.options.onStatus('reconnecting');
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  private async read(body: ReadableStream<Uint8Array>) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      const parsed = parseSseBuffer(buffer + decoder.decode(value, { stream: true }));
      buffer = parsed.rest;
      for (const message of parsed.messages) {
        try {
          this.options.onEvent(JSON.parse(message.data) as WorkspaceEvent);
        } catch {
          continue;
        }
      }
    }
  }
}
