import { pickPersisted, useAppStore } from '../../store';
import { buildExport, downloadJson, exportFileName } from '../../store/importExport';

/** Downloads the full persisted progress as zerotoprod-progress-YYYY-MM-DD.json. */
export function exportProgress() {
  downloadJson(exportFileName(), buildExport(pickPersisted(useAppStore.getState())));
}
