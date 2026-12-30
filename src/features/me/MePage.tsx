import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { GLOSSARY, allAvailableLessonRefs } from '../../content/registry';
import { levelForXp } from '../../domain/levels';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { pickPersisted, useAppStore } from '../../store';
import {
  buildExport,
  downloadJson,
  exportFileName,
  parseImport,
  type ImportSummary,
} from '../../store/importExport';
import type { PersistedState } from '../../store/persistSchema';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Dialog } from '../../ui/Dialog';
import { PageHeader } from '../../ui/PageHeader';
import { Segmented } from '../../widgets/common/fields';
import { WIDGETS } from '../../widgets/registry';
import { usePrs } from '../shared/useProgress';

function knownIds() {
  return {
    lessonRefs: new Set(allAvailableLessonRefs()),
    termIds: new Set(GLOSSARY.map((t) => t.id)),
    toolIds: new Set(WIDGETS.map((w) => w.id)),
  };
}

export function exportProgress() {
  downloadJson(exportFileName(), buildExport(pickPersisted(useAppStore.getState())));
}

export default function MePage() {
  useDocumentTitle('Me');
  const prs = usePrs();
  const xp = useAppStore((s) => s.xp.total);
  const streak = useAppStore((s) => s.streak);
  const lessons = useAppStore((s) => s.lessons);
  const bookmarks = useAppStore((s) => s.bookmarks.length);
  const settings = useAppStore((s) => s.settings);
  const setTheme = useAppStore((s) => s.setTheme);
  const setReducedMotion = useAppStore((s) => s.setReducedMotion);
  const replaceAll = useAppStore((s) => s.replaceAll);
  const mergeIn = useAppStore((s) => s.mergeIn);
  const resetAll = useAppStore((s) => s.resetAll);

  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ state: PersistedState; summary: ImportSummary } | null>(
    null,
  );
  const [message, setMessage] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const completed = Object.values(lessons).filter((l) => l.completedAt).length;

  const onFile = async (file: File | undefined) => {
    setImportError(null);
    setMessage('');
    if (!file) return;
    const text = file.size <= 1024 * 1024 ? await file.text() : '';
    const result = parseImport(text, file.size, knownIds());
    if (fileRef.current) fileRef.current.value = '';
    if (!result.ok) setImportError(result.error);
    else setPending({ state: result.state, summary: result.summary });
  };

  const apply = (mode: 'replace' | 'merge') => {
    if (!pending) return;
    if (mode === 'replace') replaceAll(pending.state);
    else mergeIn(pending.state);
    setPending(null);
    setMessage(
      mode === 'replace'
        ? 'Progress replaced with the imported file.'
        : 'Imported progress merged with yours.',
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Me"
        subtitle="Your stats, settings and data. Everything lives in this browser only."
      />

      <Card>
        <h2 className="font-semibold">Stats</h2>
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['Total XP', xp.toLocaleString('en-US')],
            ['Level', String(levelForXp(xp))],
            ['Lessons completed', String(completed)],
            ['Longest streak', `${streak.longest} days`],
            ['Readiness score', `${prs.score} (${prs.band})`],
            ['Coverage', prs.coverageLabel],
            ['Bookmarks', String(bookmarks)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-surface-2 p-2">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm">
          <Link to="/bookmarks" className="text-accent underline">
            View bookmarks
          </Link>
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">Settings</h2>
        <div className="flex flex-wrap gap-6">
          <Segmented
            label="Theme"
            value={settings.theme}
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
            ]}
            onChange={setTheme}
          />
          <Segmented
            label="Reduce motion"
            value={settings.reducedMotion}
            options={[
              { value: 'system', label: 'Follow system' },
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' },
            ]}
            onChange={setReducedMotion}
          />
        </div>
      </Card>

      <Card>
        <h2 className="font-semibold">Your data</h2>
        <p className="mt-1 max-w-prose text-sm text-muted">
          Clearing browser data deletes your progress. Export a backup now and then, or to move to
          another browser.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={exportProgress}
            icon={<Download size={18} aria-hidden="true" />}
          >
            Export progress
          </Button>
          <Button
            onClick={() => fileRef.current?.click()}
            icon={<Upload size={18} aria-hidden="true" />}
          >
            Import progress
          </Button>
          <Button
            variant="danger"
            onClick={() => setResetOpen(true)}
            icon={<RotateCcw size={18} aria-hidden="true" />}
          >
            Reset progress
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose a progress file to import"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </div>
        <div aria-live="polite">
          {importError && (
            <p role="alert" className="mt-3 text-sm text-danger">
              Import failed: {importError} Your current progress was not changed.
            </p>
          )}
          {message && <p className="mt-3 text-sm text-success">{message}</p>}
        </div>
      </Card>

      <Dialog
        open={!!pending}
        onClose={() => setPending(null)}
        title="Import progress"
        footer={
          <>
            <Button onClick={() => setPending(null)}>Cancel</Button>
            <Button onClick={() => apply('merge')}>Merge with mine</Button>
            <Button variant="primary" onClick={() => apply('replace')}>
              Replace mine
            </Button>
          </>
        }
      >
        {pending && (
          <div className="space-y-2 text-sm">
            <p>This file contains:</p>
            <ul className="list-disc pl-5">
              <li>{pending.summary.lessonsCompleted} completed lessons</li>
              <li>{pending.summary.xp.toLocaleString('en-US')} XP</li>
              <li>{pending.summary.bookmarks} bookmarks</li>
            </ul>
            {pending.summary.dropped > 0 && (
              <p className="text-warning">
                {pending.summary.dropped} entries refer to lessons, terms or tools that do not exist
                in this version and will be skipped.
              </p>
            )}
            <p className="text-muted">
              <strong>Merge</strong> keeps everything from both. <strong>Replace</strong> discards
              your current progress. Your theme settings stay as they are.
            </p>
          </div>
        )}
      </Dialog>

      <Dialog
        open={resetOpen}
        onClose={() => {
          setResetOpen(false);
          setConfirmText('');
        }}
        title="Reset all progress?"
        footer={
          <>
            <Button onClick={exportProgress} icon={<Download size={18} aria-hidden="true" />}>
              Export first
            </Button>
            <Button
              variant="danger"
              disabled={confirmText !== 'RESET'}
              onClick={() => {
                resetAll();
                setResetOpen(false);
                setConfirmText('');
                setMessage('All progress was reset.');
              }}
            >
              Reset everything
            </Button>
          </>
        }
      >
        <p className="text-sm">
          This deletes completed lessons, XP, streaks, bookmarks and saved tool inputs from this
          browser. It cannot be undone unless you have an export.
        </p>
        <label htmlFor="reset-confirm" className="mt-3 block text-sm font-medium">
          Type RESET to confirm
        </label>
        <input
          id="reset-confirm"
          data-autofocus
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          autoComplete="off"
          className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-bg px-3 font-mono"
        />
      </Dialog>
    </div>
  );
}
