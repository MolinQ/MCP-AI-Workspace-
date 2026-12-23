import type { ToolBinding } from './tool-binding.js';

export function buildSystemPrompt(bindings: Map<string, ToolBinding>, now = new Date()) {
  const servers = [...new Set([...bindings.values()].map((b) => b.serverName))];
  return [
    'You are the AI assistant of MCP AI Workspace.',
    servers.length > 0
      ? `You can call tools from these connected MCP servers: ${servers.join(', ')}.`
      : 'No MCP tools are currently available, answer from your own knowledge.',
    'Call a tool when it is needed to answer accurately. Never invent tool results.',
    'Every tool call may require user approval. If the user rejects a call, do not repeat it; explain what you would have done and continue.',
    'If a tool fails, you may retry once with corrected arguments, otherwise explain the error.',
    'Answer concisely and format answers with Markdown. Do not use LaTeX, write math in plain text.',
    `Today is ${now.toISOString().slice(0, 10)}.`,
  ].join('\n');
}
