import { useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Flame, Info, Sparkles, Star, Trophy, X } from 'lucide-react';
import { TRACKS, findLessonSummary, getTrack } from '../../content/registry';
import { START_FROM_ZERO } from '../../content/path';
import { TIER_LABEL, parseLessonRef } from '../../content/schema';
import { lastNDates, localDate } from '../../domain/date';
import { levelProgress } from '../../domain/levels';
import { nextLesson } from '../../domain/nextLesson';
import { isLive } from '../../domain/prs';
import { displayStreak } from '../../domain/streak';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useAppStore } from '../../store';
import { Badge } from '../../ui/Badge';
import { Button, ButtonLink } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ProgressRing } from '../../ui/ProgressRing';
import { trackColor } from '../../ui/icons';
import { TrackCard } from '../shared/TrackCard';
import { useProgressMap, usePrs } from '../shared/useProgress';
import { NavModeSwitch } from '../stages/NavModeSwitch';
import { WhereAmI } from '../stages/WhereAmI';
import { currentStage, stageCompletion, stageGroups } from '../stages/stageData';

function Welcome({ onDismiss }: { onDismiss: () => void }) {
  return (
    <Card className="relative border-accent">
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss welcome"
        className="absolute right-2 top-2 inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
      >
        <X size={18} aria-hidden="true" />
      </button>
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Sparkles size={20} className="text-accent" aria-hidden="true" /> Welcome to ZeroToProd
        Academy
      </h2>
      <p className="mt-2 max-w-prose">
        You will learn by running a fictional e-commerce platform, <strong>ShopStack</strong>, from
        first principles to production. Follow the <strong>Start from Zero</strong> path so no
        fundamental gets skipped.
      </p>
      <p className="mt-2 text-sm text-muted">Every lesson has the same five parts:</p>
      <ol className="mt-1 grid gap-1 pl-5 text-sm sm:grid-cols-2 list-decimal">
        <li>Why it exists: a plain-English mental model</li>
        <li>A visual diagram of the flow</li>
        <li>A hands-on simulator you can break</li>
        <li>A common production trap and its fix</li>
        <li>A Quick Check with three levels of hints</li>
      </ol>
      <p className="mt-3 text-sm text-muted">
        Everything runs in your browser. Nothing is sent anywhere. Use Me → Export to back up your
        progress.
      </p>
    </Card>
  );
}

export default function DashboardPage() {
  useDocumentTitle('Home');
  const lessons = useProgressMap();
  const prs = usePrs();
  const xp = useAppStore((s) => s.xp.total);
  const streak = useAppStore((s) => s.streak);
  const settings = useAppStore((s) => s.settings);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const markWelcomeSeen = useAppStore((s) => s.markWelcomeSeen);
  const setLastSeenLiveTracks = useAppStore((s) => s.setLastSeenLiveTracks);

  const navMode = settings.navMode;
  const awarded = useAppStore((s) => s.xp.awarded);
  const stage = currentStage(lessons);
  const groups = stageGroups();
  const today = localDate();
  const next = nextLesson(START_FROM_ZERO, TRACKS, lessons);
  const level = levelProgress(xp);
  const week = lastNDates(7);
  const liveIds = useMemo(() => TRACKS.filter(isLive).map((t) => t.id), []);
  const newlyLive = settings.lastSeenLiveTrackIds.length
    ? liveIds.filter((id) => !settings.lastSeenLiveTrackIds.includes(id))
    : [];

  useEffect(() => {
    if (settings.lastSeenLiveTrackIds.length === 0 && liveIds.length > 0)
      setLastSeenLiveTracks(liveIds);
  }, [settings.lastSeenLiveTrackIds.length, liveIds, setLastSeenLiveTracks]);

  const lessonBookmarks = bookmarks.filter((b) => b.kind === 'lesson').slice(0, 5);
  const hasProgress = xp > 0;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        {hasProgress ? 'Welcome back' : 'Start from zero. Finish production-ready.'}
      </h1>

      {!settings.seenWelcome && <Welcome onDismiss={markWelcomeSeen} />}

      {newlyLive.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-accent bg-surface p-3 text-sm"
        >
          <Info size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <p className="flex-1">
            New track live: {newlyLive.map((id) => getTrack(id)?.title).join(', ')}. Your Production
            Readiness Score now covers {prs.coverageLabel.replace(' live', '')}, so it may have
            dropped. That is expected.
          </p>
          <Button size="sm" variant="ghost" onClick={() => setLastSeenLiveTracks(liveIds)}>
            Got it
          </Button>
        </div>
      )}

      <WhereAmI stage={stage} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <p className="text-sm font-medium text-accent">Start from Zero path</p>
          {next.kind === 'lesson' ? (
            <>
              <h2 className="mt-1 text-xl font-semibold">{next.lesson.title}</h2>
              <p className="mt-1 max-w-prose text-muted">{next.lesson.summary}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Badge tone="accent">{getTrack(next.lesson.trackId)?.shortTitle}</Badge>
                <Badge>{TIER_LABEL[next.lesson.tier]}</Badge>
                <span className="text-muted">
                  About {next.lesson.minutes} min · Step {next.position} of {next.total}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <ButtonLink
                  variant="primary"
                  to={`/tracks/${next.lesson.trackId}/${next.lesson.id}`}
                >
                  {lessons[next.ref] ? 'Continue' : 'Start lesson'}{' '}
                  <ArrowRight size={18} aria-hidden="true" />
                </ButtonLink>
                <ButtonLink to="/path">See the full path</ButtonLink>
              </div>
            </>
          ) : (
            <>
              <h2 className="mt-1 text-xl font-semibold">You have finished every lesson</h2>
              <p className="mt-1 text-muted">
                Prove it under pressure: take the Readiness Exam and run the production mini-labs.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ButtonLink variant="primary" to="/exam">
                  Take the Readiness Exam
                </ButtonLink>
                <ButtonLink to="/labs">Open the mini-labs</ButtonLink>
              </div>
            </>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold">Your momentum</h2>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-surface-2 p-2">
              <dt className="text-xs text-muted">Streak</dt>
              <dd className="flex items-center justify-center gap-1 text-xl font-bold">
                <Flame size={18} className="text-warning" aria-hidden="true" />
                {displayStreak(streak, today)}
              </dd>
            </div>
            <div className="rounded-lg bg-surface-2 p-2">
              <dt className="text-xs text-muted">XP</dt>
              <dd className="flex items-center justify-center gap-1 text-xl font-bold">
                <Star size={18} className="text-accent" aria-hidden="true" />
                {xp.toLocaleString('en-US')}
              </dd>
            </div>
            <div className="rounded-lg bg-surface-2 p-2">
              <dt className="text-xs text-muted">Level</dt>
              <dd className="flex items-center justify-center gap-1 text-xl font-bold">
                <Trophy size={18} className="text-success" aria-hidden="true" />
                {level.level}
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted">
            Longest streak {streak.longest} {streak.longest === 1 ? 'day' : 'days'} ·{' '}
            {level.needed - level.current} XP to level {level.level + 1}
          </p>
          <div className="mt-3">
            <p className="text-xs font-medium text-muted">Last 7 days</p>
            <ul className="mt-1 flex gap-1.5" aria-label="Activity in the last 7 days">
              {week.map((d) => {
                const active = streak.activeDates.includes(d);
                const day = new Date(`${d}T12:00:00`).toLocaleDateString('en-US', {
                  weekday: 'narrow',
                });
                return (
                  <li key={d} className="flex flex-1 flex-col items-center gap-1">
                    <span
                      className={`flex h-8 w-full items-center justify-center rounded text-xs font-semibold ${
                        active ? 'bg-accent text-on-accent' : 'border border-border text-muted'
                      }`}
                    >
                      {active ? '✓' : ''}
                      <span className="sr-only">
                        {d}: {active ? 'active' : 'no activity'}
                      </span>
                    </span>
                    <span className="text-xs text-muted" aria-hidden="true">
                      {day}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-start gap-4">
          <ProgressRing
            value={prs.score / 100}
            size={96}
            stroke={9}
            label={`Production Readiness Score ${prs.score} out of 100`}
          >
            <span className="text-2xl">{prs.score}</span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">Production Readiness Score</h2>
              <Badge tone="accent">{prs.coverageLabel}</Badge>
            </div>
            <p className="mt-1">
              Band: <strong>{prs.band}</strong>
            </p>
            <p className="mt-1 max-w-prose text-sm text-muted">
              Averaged over live tracks only. Each track score is 60% lessons completed
              (Production-Ready lessons weigh 3x, Intermediate 2x) and 40% Quick Check answers right
              on the first try, minus a quarter for each hint used.
            </p>
          </div>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {prs.tracks.map((s) => {
            const t = getTrack(s.trackId);
            if (!t) return null;
            return (
              <li key={s.trackId} className="text-sm">
                <div className="flex justify-between">
                  <span>{t.shortTitle}</span>
                  <span className="font-mono">{s.live ? `${s.score}/100` : 'not live yet'}</span>
                </div>
                <div className="mt-1 h-2 rounded bg-surface-2">
                  <div
                    className="h-2 rounded"
                    style={{ width: `${s.live ? s.score : 0}%`, background: trackColor(s.trackId) }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        {prs.focusAreas.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">Suggested focus</h3>
            <ul className="mt-1 space-y-1">
              {prs.focusAreas.map((f) => {
                const parsed = parseLessonRef(f.ref);
                return (
                  <li key={f.ref}>
                    <Link
                      className="text-accent underline"
                      to={`/tracks/${parsed?.trackId}/${parsed?.lessonId}`}
                    >
                      {f.title}
                    </Link>{' '}
                    <span className="text-sm text-muted">· Quick Check mastery {f.score}%</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Card>

      <section aria-labelledby="roadmap-heading" className="space-y-3">
        <h2 id="roadmap-heading" className="text-lg font-semibold">
          Mastery roadmap
        </h2>
        <NavModeSwitch />
        {navMode === 'stages' ? (
          <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {groups.map((g) => {
              const c = stageCompletion(g, lessons, awarded);
              return (
                <li key={g.meta.stage}>
                  <Link
                    to={`/path#stage-${g.meta.stage}`}
                    className={`flex h-full flex-col gap-1 rounded-xl border bg-surface p-4 hover:border-border-strong ${
                      g.meta.stage === stage ? 'border-accent' : 'border-border'
                    }`}
                  >
                    <span className="text-sm font-medium text-accent">Stage {g.meta.stage} of 6</span>
                    <span className="font-semibold">{g.meta.title}</span>
                    <span className="text-sm text-muted">{g.meta.topics.join(' · ')}</span>
                    <span className="mt-auto pt-2 text-sm">
                      {c.done} of {c.total} lessons and labs done
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {TRACKS.map((t) => (
              <TrackCard key={t.id} track={t} score={prs.tracks.find((s) => s.trackId === t.id)} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="more-heading">
        <h2 id="more-heading" className="mb-2 text-lg font-semibold">
          Test and look up
        </h2>
        <ul className="grid gap-2 sm:grid-cols-3">
          <li>
            <ButtonLink className="w-full" to="/exam">
              Readiness Exam
            </ButtonLink>
          </li>
          <li>
            <ButtonLink className="w-full" to="/labs">
              Production Mini-Labs
            </ButtonLink>
          </li>
          <li>
            <ButtonLink className="w-full" to="/glossary">
              Glossary
            </ButtonLink>
          </li>
        </ul>
      </section>

      {lessonBookmarks.length > 0 && (
        <section aria-labelledby="bm-heading">
          <h2 id="bm-heading" className="mb-2 text-lg font-semibold">
            Recent bookmarks
          </h2>
          <ul className="space-y-1">
            {lessonBookmarks.map((b) => {
              const p = parseLessonRef(b.id);
              const l = p ? findLessonSummary(p.trackId, p.lessonId) : undefined;
              if (!l || !p) return null;
              return (
                <li key={b.id}>
                  <Link className="text-accent underline" to={`/tracks/${p.trackId}/${p.lessonId}`}>
                    {l.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
