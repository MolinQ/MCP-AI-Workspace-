import { z } from 'zod';

export const inspectorTabSchema = z.enum(['timeline', 'inspector']);
export const sidebarTabSchema = z.enum(['chats', 'servers', 'tools']);

export const workspaceLayoutSchema = z.object({
  panels: z.record(z.string(), z.number()).optional(),
  activeConversationId: z.string().nullable().optional(),
  sidebarTab: sidebarTabSchema.optional(),
  rightTab: inspectorTabSchema.optional(),
});

export const workspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  layout: workspaceLayoutSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const workspaceInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(48, 'Name must be at most 48 characters'),
});

export const workspaceUpdateSchema = z.object({
  name: workspaceInputSchema.shape.name.optional(),
  layout: workspaceLayoutSchema.optional(),
});

export type SidebarTab = z.infer<typeof sidebarTabSchema>;
export type InspectorTab = z.infer<typeof inspectorTabSchema>;
export type WorkspaceLayout = z.infer<typeof workspaceLayoutSchema>;
export type WorkspaceDto = z.infer<typeof workspaceSchema>;
export type WorkspaceInput = z.infer<typeof workspaceInputSchema>;
export type WorkspaceUpdate = z.infer<typeof workspaceUpdateSchema>;
