import { getTrack } from '../../content/registry';
import { WIDGETS } from '../../widgets/registry';
import type { WidgetMeta } from '../../widgets/types';

/** Standalone tools whose track is available. Planned tracks are excluded automatically. */
export function liveTools(widgets: WidgetMeta[] = WIDGETS): WidgetMeta[] {
  return widgets.filter((w) => w.standaloneTool && getTrack(w.trackId)?.status === 'available');
}
