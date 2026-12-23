export type ApprovalDecision = 'approved' | 'rejected' | 'cancelled';

export class ApprovalRegistry {
  private readonly pending = new Map<string, (decision: ApprovalDecision) => void>();

  wait(executionId: string, signal: AbortSignal): Promise<ApprovalDecision> {
    return new Promise((resolve) => {
      const finish = (decision: ApprovalDecision) => {
        this.pending.delete(executionId);
        signal.removeEventListener('abort', onAbort);
        resolve(decision);
      };
      const onAbort = () => finish('cancelled');

      if (signal.aborted) {
        finish('cancelled');
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
      this.pending.set(executionId, finish);
    });
  }

  resolve(executionId: string, decision: ApprovalDecision) {
    const finish = this.pending.get(executionId);
    if (!finish) return false;
    finish(decision);
    return true;
  }

  isPending(executionId: string) {
    return this.pending.has(executionId);
  }
}
