import { WIDGETS } from './catalog';
import type { WidgetMeta } from './types';

export { WIDGETS };

export function getWidget(id: string | undefined): WidgetMeta | undefined {
  return WIDGETS.find((w) => w.id === id);
}
