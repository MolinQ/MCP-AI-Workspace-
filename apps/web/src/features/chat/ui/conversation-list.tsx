import { memo, useState, type FormEvent } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { MessagesSquare, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ConversationDto } from '@mcp-ai/shared';
import { conversationPath, workspacePath } from '@/shared/config/paths';
import { cn } from '@/shared/lib/cn';
import { formatRelativeTime } from '@/shared/lib/format';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import {
  Alert,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  IconButton,
  SearchInput,
  Spinner,
  TextField,
} from '@/shared/ui';
import {
  useConversations,
  useCreateConversation,
  useDeleteConversation,
  useRenameConversation,
} from '../api/chat.queries';

function RenameForm({ conversation, onDone }: { conversation: ConversationDto; onDone: () => void }) {
  const rename = useRenameConversation();
  const [title, setTitle] = useState(conversation.title);
  const [error, setError] = useState<string>();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Title is required');
      return;
    }
    rename.mutate({ id: conversation.id, title: title.trim() }, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <TextField
        label="Title"
        value={title}
        maxLength={120}
        autoFocus
        required
        error={error}
        onChange={(event) => {
          setTitle(event.target.value);
          setError(undefined);
        }}
      />
      <div className="flex justify-end">
        <Button type="submit" isLoading={rename.isPending}>
          Save
        </Button>
      </div>
    </form>
  );
}

const ConversationRow = memo(function ConversationRow({
  conversation,
  onRename,
  onDelete,
}: {
  conversation: ConversationDto;
  onRename: (conversation: ConversationDto) => void;
  onDelete: (conversation: ConversationDto) => void;
}) {
  return (
    <li className="group relative">
      <NavLink
        to={conversationPath(conversation.workspaceId, conversation.id)}
        className={({ isActive }) =>
          cn(
            'flex flex-col gap-0.5 rounded-md px-2.5 py-2 pr-16 hover:bg-surface-hover',
            isActive && 'bg-primary/10',
          )
        }
      >
        <span className="truncate text-sm font-medium">{conversation.title}</span>
        <span className="truncate text-xs text-muted-foreground">
          {conversation.preview ?? 'No messages yet'}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {formatRelativeTime(conversation.updatedAt)}
        </span>
      </NavLink>
      <div className="absolute top-1.5 right-1.5 flex opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        <IconButton icon={Pencil} label={`Rename ${conversation.title}`} onClick={() => onRename(conversation)} />
        <IconButton
          icon={Trash2}
          tone="danger"
          label={`Delete ${conversation.title}`}
          onClick={() => onDelete(conversation)}
        />
      </div>
    </li>
  );
});

interface ConversationListProps {
  workspaceId: string;
  activeConversationId: string | undefined;
}

export function ConversationList({ workspaceId, activeConversationId }: ConversationListProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const conversations = useConversations(workspaceId, debouncedSearch);
  const create = useCreateConversation(workspaceId);
  const remove = useDeleteConversation(workspaceId);
  const [renaming, setRenaming] = useState<ConversationDto | null>(null);
  const [deleting, setDeleting] = useState<ConversationDto | null>(null);

  const startConversation = () =>
    create.mutate(undefined, {
      onSuccess: (conversation) => navigate(conversationPath(workspaceId, conversation.id)),
    });

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-2 p-3">
        <Button size="sm" onClick={startConversation} isLoading={create.isPending}>
          <Plus aria-hidden="true" className="size-3.5" />
          New conversation
        </Button>
        <SearchInput
          label="Search conversations"
          placeholder="Search titles and messages"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {conversations.isPending && <Spinner className="mx-auto mt-6 size-5" label="Loading conversations" />}
        {conversations.isError && (
          <Alert tone="danger">Could not load conversations: {conversations.error.message}</Alert>
        )}
        {conversations.data?.length === 0 && (
          <EmptyState
            icon={MessagesSquare}
            title={debouncedSearch ? 'No matches' : 'No conversations yet'}
            description={debouncedSearch ? `Nothing found for “${debouncedSearch}”.` : 'Start one to chat with the assistant.'}
          />
        )}
        <ul className="flex flex-col gap-0.5" aria-label="Conversations">
          {conversations.data?.map((conversation) => (
            <ConversationRow
              key={conversation.id}
              conversation={conversation}
              onRename={setRenaming}
              onDelete={setDeleting}
            />
          ))}
        </ul>
      </div>

      <Dialog open={renaming !== null} onClose={() => setRenaming(null)} title="Rename conversation">
        {renaming && <RenameForm conversation={renaming} onDone={() => setRenaming(null)} />}
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete conversation?"
        description={`“${deleting?.title ?? ''}” and its tool history will be permanently deleted.`}
        confirmLabel="Delete"
        isLoading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => {
              if (deleting.id === activeConversationId) navigate(workspacePath(workspaceId));
              setDeleting(null);
            },
          });
        }}
      />
    </div>
  );
}
