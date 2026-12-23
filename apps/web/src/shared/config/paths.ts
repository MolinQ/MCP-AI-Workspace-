export const paths = {
  home: '/',
  login: '/login',
  register: '/register',
  workspace: '/w/:workspaceId',
  conversation: '/w/:workspaceId/c/:conversationId',
} as const;

export const workspacePath = (workspaceId: string) => `/w/${workspaceId}`;

export const conversationPath = (workspaceId: string, conversationId: string) =>
  `/w/${workspaceId}/c/${conversationId}`;

export interface RedirectState {
  from?: string;
}
