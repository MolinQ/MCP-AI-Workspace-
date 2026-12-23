import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { useSessionExpiry } from '@/features/auth';
import { selectResolvedScheme, useThemeStore } from '@/features/theme';
import { createQueryClient } from './query-client';

function SessionExpiryListener() {
  useSessionExpiry();
  return null;
}

function ThemedToaster() {
  const scheme = useThemeStore(selectResolvedScheme);
  return <Toaster theme={scheme} position="bottom-right" closeButton richColors />;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <SessionExpiryListener />
      {children}
      <ThemedToaster />
    </QueryClientProvider>
  );
}
