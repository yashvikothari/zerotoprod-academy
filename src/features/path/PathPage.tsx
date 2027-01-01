import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { CheckCircle2, Circle } from 'lucide-react';
import { TRACKS } from '../../content/registry';
import { START_FROM_ZERO } from '../../content/path';
import { lessonRef, TIER_LABEL } from '../../content/schema';
import { nextLesson } from '../../domain/nextLesson';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useAppStore } from '../../store';
import { Badge } from '../../ui/Badge';
import { PageHeader } from '../../ui/PageHeader';
import { NavModeSwitch } from '../stages/NavModeSwitch';
import { StageLadder } from '../stages/StageLadder';
import { SymptomJump } from '../stages/SymptomJump';
import { WhereAmI } from '../stages/WhereAmI';
import { currentStage } from '../stages/stageData';
import { useProgressMap } from '../shared/useProgress';

function TrackLists() {
  const progress = useProgressMap();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {TRACKS.map((t) => (
        <section key={t.id} aria-labelledby={`tl-${t.id}`} className="rounded-xl border border-border bg-surface p-4">
          <h2 id={`tl-${t.id}`} className="text-lg font-semibold">
            <Link to={`/tracks/${t.id}`} className="hover:underline">
              {t.title}
            </Link>
          </h2>
          <p className="mt-1 text-sm text-muted">{t.description}</p>
          {t.status === 'available' ? (
            <ul className="mt-3 space-y-1">
              {[...t.lessonIndex]
                .sort((a, b) => a.stage - b.stage)
                .map((l) => {
                  const done = !!progress[lessonRef(t.id, l.id)]?.completedAt;
                  return (
                    <li key={l.id}>
                      <Link
                        to={`/tracks/${t.id}/${l.id}`}
                        className="flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-surface-2"
                      >
                        {done ? (
                          <CheckCircle2 size={18} className="shrink-0 text-success" aria-hidden="true" />
                        ) : (
                          <Circle size={18} className="shrink-0 text-muted" aria-hidden="true" />
                        )}
                        <span className="sr-only">{done ? 'Completed: ' : 'Not completed: '}</span>
                        <span className="min-w-0 flex-1">{l.title}</span>
                        <Badge>Stage {l.stage}</Badge>
                        <span className="sr-only">{TIER_LABEL[l.tier]}</span>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">Coming in Sprint {t.plannedSprint}</p>
          )}
        </section>
      ))}
    </div>
  );
}

/** The Roadmap: the 6-stage beginner ladder or the 6 domain tracks, plus Symptom Quick-Jump. */
export default function PathPage() {
  useDocumentTitle('Roadmap');
  const progress = useProgressMap();
  const awarded = useAppStore((s) => s.xp.awarded);
  const mode = useAppStore((s) => s.settings.navMode);
  const next = nextLesson(START_FROM_ZERO, TRACKS, progress);
  const stage = currentStage(progress);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'start' });
  }, [hash, mode]);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Roadmap"
        subtitle="Start from Zero climbs six stages in an order where nothing is skipped. Prefer a domain? Browse the six tracks instead. Prerequisites are advice, never locks."
      />
      <NavModeSwitch />
      <WhereAmI stage={stage} />
      <SymptomJump />
      {mode === 'stages' ? (
        <StageLadder progress={progress} awarded={awarded} current={stage} nextRef={next.kind === 'lesson' ? next.ref : undefined} />
      ) : (
        <TrackLists />
      )}
    </div>
  );
}
