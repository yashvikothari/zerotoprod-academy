import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { getWidget } from '../../widgets/registry';
import type { WidgetProps } from '../../widgets/types';
import { ErrorBoundary } from '../../ui/ErrorBoundary';

const cache = new Map<string, LazyExoticComponent<ComponentType<WidgetProps>>>();

function lazyWidget(id: string) {
  let c = cache.get(id);
  if (!c) {
    const meta = getWidget(id);
    if (!meta) return null;
    c = lazy(meta.load);
    cache.set(id, c);
  }
  return c;
}

export function WidgetHost({ widgetId, ...props }: WidgetProps & { widgetId: string }) {
  const Widget = lazyWidget(widgetId);
  if (!Widget) {
    return (
      <p role="alert" className="text-danger">
        Unknown widget: {widgetId}
      </p>
    );
  }
  return (
    <ErrorBoundary label="This simulator">
      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-xl bg-surface-2" aria-busy="true">
            <span className="sr-only">Loading simulator…</span>
          </div>
        }
      >
        <Widget {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
