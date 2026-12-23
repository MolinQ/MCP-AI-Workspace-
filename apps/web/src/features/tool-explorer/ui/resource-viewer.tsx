import { RefreshCw } from 'lucide-react';
import { ContentView } from '@/entities/result';
import { downloadFile, safeFilename } from '@/shared/lib/download';
import { Alert, Badge, CopyButton, IconButton, Spinner } from '@/shared/ui';
import { useResourceContent, useResources } from '../api/tool.queries';

export function ResourceViewer({ serverId, uri }: { serverId: string; uri: string }) {
  const resources = useResources();
  const content = useResourceContent(serverId, uri);
  const resource = resources.data?.find(
    (candidate) => candidate.serverId === serverId && candidate.uri === uri,
  );

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1.5">
        <p className="text-xs text-muted-foreground">{resource?.serverName ?? 'Resource'}</p>
        <div className="flex items-start gap-2">
          <h2 className="flex-1 text-base font-semibold break-words">
            {resource?.title ?? resource?.name ?? uri}
          </h2>
          <IconButton
            icon={RefreshCw}
            label="Reload resource"
            onClick={() => content.refetch()}
            isLoading={content.isFetching}
          />
        </div>
        <p className="font-mono text-xs break-all text-muted-foreground">{uri}</p>
        {resource?.description && <p className="text-sm text-muted-foreground">{resource.description}</p>}
      </header>

      {content.isPending && <Spinner className="mx-auto size-5" label="Loading resource" />}
      {content.isError && <Alert tone="danger">{content.error.message}</Alert>}

      {content.data?.map((item, index) => (
        <section key={`${item.uri}-${index}`} className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            {item.mimeType && <Badge>{item.mimeType}</Badge>}
            <span className="flex-1" />
            {item.text !== null && (
              <>
                <CopyButton getText={() => item.text ?? ''} />
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(safeFilename(item.uri || 'resource'), item.text ?? '', item.mimeType ?? 'text/plain')
                  }
                  className="h-7 cursor-pointer rounded-md px-2 text-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                >
                  Download
                </button>
              </>
            )}
          </div>
          {item.text !== null ? (
            <ContentView text={item.text} mimeType={item.mimeType} />
          ) : (
            <p className="text-xs text-muted-foreground">
              Binary content ({Math.round(((item.blob ?? '').length * 3) / 4 / 1024)} KB)
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
