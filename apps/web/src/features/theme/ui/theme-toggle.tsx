import { Moon, Sun } from 'lucide-react';
import { Button } from '@/shared/ui';
import { selectResolvedScheme, useThemeStore } from '../model/theme.store';

export function ThemeToggle() {
  const scheme = useThemeStore(selectResolvedScheme);
  const toggle = useThemeStore((state) => state.toggle);
  const Icon = scheme === 'dark' ? Moon : Sun;
  const nextLabel = scheme === 'dark' ? 'light' : 'dark';

  return (
    <Button variant="ghost" size="icon" onClick={toggle}>
      <Icon aria-hidden="true" className="size-4" />
      <span className="sr-only">Switch to {nextLabel} theme</span>
    </Button>
  );
}
