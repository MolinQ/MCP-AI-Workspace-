import { EventEmitter } from 'node:events';
import type { WorkspaceEvent } from '@mcp-ai/shared';

type Listener = (event: WorkspaceEvent) => void;

export class EventBus {
  private readonly emitter = new EventEmitter().setMaxListeners(0);

  publish(userId: string, event: WorkspaceEvent) {
    this.emitter.emit(userId, event);
  }

  subscribe(userId: string, listener: Listener) {
    this.emitter.on(userId, listener);
    return () => {
      this.emitter.off(userId, listener);
    };
  }
}
