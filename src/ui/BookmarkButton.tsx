import { Bookmark, BookmarkCheck } from 'lucide-react';
import { useAppStore } from '../store';
import type { Bookmark as BookmarkT } from '../store/persistSchema';
import { cn } from './cn';

export function BookmarkButton({
  kind,
  id,
  label,
  className,
}: {
  kind: BookmarkT['kind'];
  id: string;
  label: string;
  className?: string;
}) {
  const on = useAppStore((s) => s.bookmarks.some((b) => b.kind === kind && b.id === id));
  const toggle = useAppStore((s) => s.toggleBookmark);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove bookmark: ${label}` : `Bookmark: ${label}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(kind, id);
      }}
      className={cn(
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-surface-2',
        on ? 'text-accent' : 'text-muted',
        className,
      )}
    >
      {on ? (
        <BookmarkCheck size={20} aria-hidden="true" />
      ) : (
        <Bookmark size={20} aria-hidden="true" />
      )}
    </button>
  );
}
