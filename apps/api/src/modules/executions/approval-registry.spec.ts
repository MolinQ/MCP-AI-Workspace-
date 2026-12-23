import { describe, expect, it } from 'vitest';
import { ApprovalRegistry } from './approval-registry.js';

describe('ApprovalRegistry', () => {
  it('resolves a pending approval with the user decision', async () => {
    const registry = new ApprovalRegistry();
    const decision = registry.wait('e1', new AbortController().signal);
    expect(registry.isPending('e1')).toBe(true);
    expect(registry.resolve('e1', 'approved')).toBe(true);
    await expect(decision).resolves.toBe('approved');
    expect(registry.isPending('e1')).toBe(false);
  });

  it('cancels when the run is aborted', async () => {
    const registry = new ApprovalRegistry();
    const controller = new AbortController();
    const decision = registry.wait('e1', controller.signal);
    controller.abort();
    await expect(decision).resolves.toBe('cancelled');
  });

  it('ignores decisions for unknown executions', () => {
    expect(new ApprovalRegistry().resolve('missing', 'rejected')).toBe(false);
  });
});
