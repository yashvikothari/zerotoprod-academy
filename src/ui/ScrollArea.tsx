import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * A scrollable container that keyboard users can focus and scroll (WCAG 2.1.1, axe
 * scrollable-region-focusable). Use it for any overflow box without focusable children.
 */
export function ScrollArea({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className={cn('overflow-auto', className)}>
      {children}
    </div>
  );
}
