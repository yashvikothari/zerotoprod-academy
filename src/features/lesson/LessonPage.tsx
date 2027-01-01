import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  PartyPopper,
} from 'lucide-react';
import { findLessonSummary, getTrack } from '../../content/registry';
import {
  lessonRef,
  parseLessonRef,
  TIER_LABEL,
  type AvailableTrack,
  type Lesson,
} from '../../content/schema';
import { LESSON_COMPLETE_XP } from '../../domain/xp';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useTrackLessons } from '../../hooks/useTrackLessons';
import { useAppStore } from '../../store';
import { Badge } from '../../ui/Badge';
import { Blocks } from '../../ui/Blocks';
import { BookmarkButton } from '../../ui/BookmarkButton';
import { Button, ButtonLink } from '../../ui/Button';
import { PageSkeleton } from '../../ui/Skeleton';
import { cn } from '../../ui/cn';
import { Diagram } from '../../diagrams/Diagram';
import { QuickCheck } from '../quiz/QuickCheck';
import NotFoundPage from '../shared/NotFoundPage';
import { WidgetHost } from '../shared/WidgetHost';
import { WhereAmI } from '../stages/WhereAmI';
import { exportProgress } from '../me/exportProgress';
import { useProgressMap } from '../shared/useProgress';

export const LESSON_SECTIONS = [
  { id: 'why', label: 'Why it exists', view: 'mental' },
  { id: 'diagram', label: 'Diagram', view: 'mental' },
  { id: 'lab', label: 'Hands-on', view: 'lab' },
  { id: 'trap', label: 'Production trap', view: 'lab' },
  { id: 'check', label: 'Quick Check', view: 'lab' },
] as const;

const VIEWS = [
  { id: 'mental', label: 'Mental Model', hint: 'Why it exists and the diagram' },
  { id: 'lab', label: 'Practice Lab', hint: 'Simulator, production trap and Quick Check' },
] as const;

export default function LessonPage() {
  const { trackId = '', lessonId = '' } = useParams();
  const track = getTrack(trackId);
  const summary = findLessonSummary(trackId, lessonId);
  useDocumentTitle(summary?.title ?? 'Not found');
  const status = useTrackLessons(track?.status === 'available' ? track : undefined);

  if (!track || track.status !== 'available' || !summary) return <NotFoundPage />;
  if (status.state === 'loading') return <PageSkeleton />;
  if (status.state === 'error') throw status.error;
  const lesson = status.lessons.find((l) => l.id === lessonId);
  if (!lesson) return <NotFoundPage />;
  return <LessonView track={track} lesson={lesson} />;
}

function LessonView({ track, lesson }: { track: AvailableTrack; lesson: Lesson }) {
  const ref = lessonRef(track.id, lesson.id);
  const location = useLocation();
  const progress = useProgressMap();
  const p = progress[ref];
  const recordWidgetUse = useAppStore((s) => s.recordWidgetUse);
  const completeLessonIfEligible = useAppStore((s) => s.completeLessonIfEligible);
  const setLastVisited = useAppStore((s) => s.setLastVisited);
  const [justCompleted, setJustCompleted] = useState(false);
  const completedCount = Object.values(progress).filter((x) => x?.completedAt).length;
  const showBackupReminder = justCompleted && completedCount > 0 && completedCount % 5 === 0;
  const view = useAppStore((s) => s.settings.lessonView);
  const setLessonView = useAppStore((s) => s.setLessonView);
  const sections = LESSON_SECTIONS.filter((s) => s.view === view);
  const [current, setCurrent] = useState<string>(sections[0]?.id ?? 'why');

  const questionIds = useMemo(() => lesson.quickCheck.map((q) => q.id), [lesson]);
  const answeredCorrect = questionIds.filter((id) => p?.quiz[id]?.correct).length;

  useEffect(() => setLastVisited(ref), [ref, setLastVisited]);

  useEffect(() => {
    if (completeLessonIfEligible(ref, lesson.tier, questionIds)) setJustCompleted(true);
  }, [p, ref, lesson.tier, questionIds, completeLessonIfEligible]);

  useEffect(() => {
    const id = location.hash.slice(1);
    const target = LESSON_SECTIONS.find((s) => s.id === id);
    if (target && target.view !== view) {
      setLessonView(target.view);
      return;
    }
    if (id) document.getElementById(id)?.scrollIntoView?.({ block: 'start' });
  }, [location.hash, view, setLessonView]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setCurrent(visible[0].target.id);
      },
      { rootMargin: '-120px 0px -60% 0px' },
    );
    for (const s of LESSON_SECTIONS) {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    }
    return () => obs.disconnect();
  }, [view]);

  const missingPrereqs = lesson.prerequisites.filter((r) => !progress[r]?.completedAt);
  const idx = track.lessonIndex.findIndex((l) => l.id === lesson.id);
  const prev = idx > 0 ? track.lessonIndex[idx - 1] : undefined;
  const next = idx >= 0 ? track.lessonIndex[idx + 1] : undefined;
  const currentIndex = LESSON_SECTIONS.findIndex((s) => s.id === current);
  const switchView = (v: (typeof VIEWS)[number]['id']) => {
    setLessonView(v);
    window.scrollTo?.({ top: 0 });
  };

  const sectionNav = (
    <ul className="flex gap-1 lg:flex-col">
      {LESSON_SECTIONS.map((s, i) => s.view !== view ? null : (
        <li key={s.id} className="shrink-0">
          <a
            href={`#${s.id}`}
            aria-current={current === s.id ? 'location' : undefined}
            className={cn(
              'flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap',
              current === s.id ? 'bg-surface-2 text-accent' : 'text-muted hover:text-text',
            )}
          >
            <span className="font-mono">{i + 1}</span>
            {s.label}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_220px] xl:gap-8">
      <article className="min-w-0">
        <nav aria-label="Breadcrumb" className="mb-2 text-sm text-muted">
          <Link to="/tracks" className="hover:text-text hover:underline">
            Tracks
          </Link>{' '}
          /{' '}
          <Link to={`/tracks/${track.id}`} className="hover:text-text hover:underline">
            {track.shortTitle}
          </Link>
        </nav>
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{lesson.title}</h1>
            <p className="mt-1 max-w-prose text-muted">{lesson.summary}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <Badge>{TIER_LABEL[lesson.tier]}</Badge>
              <span className="inline-flex items-center gap-1 text-muted">
                <Clock size={14} aria-hidden="true" /> About {lesson.minutes} min
              </span>
              {p?.completedAt && <Badge tone="success">Complete</Badge>}
            </div>
          </div>
          <BookmarkButton kind="lesson" id={ref} label={lesson.title} />
        </header>

        {missingPrereqs.length > 0 && (
          <div
            role="note"
            className="mb-4 flex gap-2 rounded-lg border border-warning bg-surface p-3 text-sm"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <p className="font-semibold">This lesson builds on:</p>
              <ul className="mt-1 list-disc pl-5">
                {missingPrereqs.map((r) => {
                  const pr = parseLessonRef(r);
                  const s = pr ? findLessonSummary(pr.trackId, pr.lessonId) : undefined;
                  return (
                    <li key={r}>
                      {pr && s ? (
                        <Link
                          className="text-accent underline"
                          to={`/tracks/${pr.trackId}/${pr.lessonId}`}
                        >
                          {s.title}
                        </Link>
                      ) : (
                        r
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-1 text-muted">
                You can continue anyway. Come back to these if something feels unfamiliar.
              </p>
            </div>
          </div>
        )}

        <div className="mb-4">
          <WhereAmI stage={lesson.stage} label="This lesson sits in" />
        </div>

        <div role="group" aria-label="Lesson view" className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => switchView(v.id)}
              className={cn(
                'min-h-11 rounded-lg px-3 py-1 text-left text-sm',
                view === v.id ? 'bg-accent text-on-accent' : 'text-muted hover:bg-surface-2 hover:text-text',
              )}
            >
              <span className="block font-semibold">{v.label}</span>
              <span className="hidden text-xs sm:block">{v.hint}</span>
            </button>
          ))}
        </div>

        <nav
          aria-label="Lesson sections"
          className="sticky top-14 z-10 -mx-4 mb-4 overflow-x-auto border-b border-border bg-bg/95 px-4 py-1 backdrop-blur xl:hidden"
        >
          {sectionNav}
        </nav>
        <p className="mb-4 text-sm text-muted" aria-live="polite">
          Section {Math.max(1, currentIndex + 1)} of {LESSON_SECTIONS.length}
        </p>

        <div className="space-y-10">
          {view === 'mental' && (
          <>
          <section id="why" aria-labelledby="h-why" className="scroll-mt-28">
            <h2 id="h-why" className="mb-1 text-xl font-semibold">
              1. Why it exists
            </h2>
            <p className="mb-3 text-lg font-medium text-accent">{lesson.mentalModel.headline}</p>
            <Blocks blocks={lesson.mentalModel.body} />
          </section>

          <section id="diagram" aria-labelledby="h-diagram" className="scroll-mt-28">
            <h2 id="h-diagram" className="mb-3 text-xl font-semibold">
              2. {lesson.diagram.title}
            </h2>
            <Diagram spec={lesson.diagram} />
          </section>

          <div className="rounded-xl border border-accent bg-surface p-4">
            <p className="font-semibold">Got the model? Now break it on purpose.</p>
            <p className="mt-1 text-sm text-muted">The Practice Lab has the simulator, the production trap and the Quick Check.</p>
            <Button className="mt-3" variant="primary" onClick={() => switchView('lab')}>
              Continue to Practice Lab <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </div>
          </>
          )}

          {view === 'lab' && (
          <>

          <section id="lab" aria-labelledby="h-lab" className="scroll-mt-28">
            <h2 id="h-lab" className="mb-3 text-xl font-semibold">
              3. Hands-on
            </h2>
            <Blocks blocks={lesson.widget.intro} />
            <div className="my-3 rounded-lg bg-surface-2 p-3">
              <p className="text-sm font-semibold">Try this</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
                {lesson.widget.tasks.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            </div>
            <WidgetHost
              widgetId={lesson.widget.widgetId}
              mode="lesson"
              onInteract={() => recordWidgetUse(ref)}
            />
          </section>

          <section id="trap" aria-labelledby="h-trap" className="scroll-mt-28">
            <h2 id="h-trap" className="mb-1 text-xl font-semibold">
              4. Production trap
            </h2>
            <p className="mb-3 text-lg font-medium text-warning">{lesson.trap.title}</p>
            <div className="space-y-5 rounded-xl border border-warning/60 bg-surface p-4">
              {(
                [
                  ['Scenario', lesson.trap.scenario],
                  ['Symptom', lesson.trap.symptom],
                  ['Root cause', lesson.trap.rootCause],
                  ['Fix', lesson.trap.fix],
                  ['Prevention', lesson.trap.prevention],
                ] as const
              ).map(([title, blocks]) => (
                <div key={title}>
                  <h3 className="mb-1 font-semibold">{title}</h3>
                  <Blocks blocks={[...blocks]} />
                </div>
              ))}
            </div>
          </section>

          <section id="check" aria-labelledby="h-check" className="scroll-mt-28">
            <h2 id="h-check" className="mb-3 text-xl font-semibold">
              5. Quick Check
            </h2>
            <QuickCheck lessonRef={ref} questions={lesson.quickCheck} />
          </section>
          </>
          )}

          <section
            aria-labelledby="h-complete"
            className="rounded-xl border border-border bg-surface p-4"
          >
            <h2 id="h-complete" className="font-semibold">
              Lesson completion
            </h2>
            <ul className="mt-2 space-y-1 text-sm">
              <li className="flex items-center gap-2">
                {p?.widgetUsed ? (
                  <CheckCircle2 size={18} className="text-success" aria-hidden="true" />
                ) : (
                  <Circle size={18} className="text-muted" aria-hidden="true" />
                )}
                Use the simulator{p?.widgetUsed ? ' (done)' : ''}
              </li>
              <li className="flex items-center gap-2">
                {answeredCorrect === questionIds.length ? (
                  <CheckCircle2 size={18} className="text-success" aria-hidden="true" />
                ) : (
                  <Circle size={18} className="text-muted" aria-hidden="true" />
                )}
                Answer every Quick Check question correctly ({answeredCorrect} of{' '}
                {questionIds.length})
              </li>
            </ul>
            <div aria-live="polite">
              {p?.completedAt && (
                <p className="mt-3 flex items-center gap-2 font-semibold text-success">
                  <PartyPopper size={18} aria-hidden="true" />
                  {justCompleted
                    ? `Lesson complete! +${LESSON_COMPLETE_XP[lesson.tier]} XP`
                    : 'Lesson complete.'}
                </p>
              )}
              {showBackupReminder && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-accent p-2 text-sm">
                  <span className="flex-1">
                    {completedCount} lessons done. Your progress only lives in this browser, so this
                    is a good moment to save a backup.
                  </span>
                  <Button size="sm" onClick={exportProgress}>
                    Export progress
                  </Button>
                </div>
              )}
            </div>
          </section>

          <nav aria-label="Lesson navigation" className="flex flex-wrap justify-between gap-2">
            {prev ? (
              <ButtonLink to={`/tracks/${track.id}/${prev.id}`}>
                <ArrowLeft size={18} aria-hidden="true" /> {prev.title}
              </ButtonLink>
            ) : (
              <span />
            )}
            {next ? (
              <ButtonLink variant="primary" to={`/tracks/${track.id}/${next.id}`}>
                {next.title} <ArrowRight size={18} aria-hidden="true" />
              </ButtonLink>
            ) : (
              <ButtonLink to={`/tracks/${track.id}`}>Back to {track.shortTitle}</ButtonLink>
            )}
          </nav>
        </div>
      </article>

      <aside className="hidden xl:block">
        <nav aria-label="Lesson outline" className="sticky top-20">
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-muted">
            On this page
          </p>
          {sectionNav}
        </nav>
      </aside>
    </div>
  );
}
