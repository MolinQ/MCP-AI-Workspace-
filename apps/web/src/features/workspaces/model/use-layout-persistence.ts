import { useCallback, useEffect, useRef } from 'react';
import type { WorkspaceDto, WorkspaceLayout } from '@mcp-ai/shared';
import { useWorkspaceUi } from '@/shared/model/workspace-ui.store';
import { useUpdateWorkspace } from '../api/workspace.queries';

const SAVE_DELAY_MS = 800;

export function useLayoutPersistence(workspace: WorkspaceDto | undefined) {
  const { mutate } = useUpdateWorkspace();
  const pending = useRef<WorkspaceLayout>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hydratedId = useRef<string | null>(null);
  const workspaceId = workspace?.id;
  const savedSidebarTab = workspace?.layout.sidebarTab;
  const savedRightTab = workspace?.layout.rightTab;

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!workspaceId || Object.keys(pending.current).length === 0) return;
    mutate({ id: workspaceId, input: { layout: pending.current } });
    pending.current = {};
  }, [mutate, workspaceId]);

  const save = useCallback(
    (layout: WorkspaceLayout) => {
      pending.current = { ...pending.current, ...layout };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    [flush],
  );

  useEffect(() => {
    if (!workspaceId) return;
    if (hydratedId.current !== workspaceId) {
      hydratedId.current = workspaceId;
      useWorkspaceUi.getState().hydrate({
        sidebarTab: savedSidebarTab,
        rightTab: savedRightTab,
      });
    }
    return useWorkspaceUi.subscribe((state, previous) => {
      if (state.sidebarTab !== previous.sidebarTab || state.rightTab !== previous.rightTab) {
        save({ sidebarTab: state.sidebarTab, rightTab: state.rightTab });
      }
    });
  }, [workspaceId, savedSidebarTab, savedRightTab, save]);

  useEffect(() => flush, [flush]);

  return save;
}
