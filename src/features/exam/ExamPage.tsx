import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, XCircle } from 'lucide-react';
import { EXAM_QUESTIONS, type ExamQuestion } from '../../content/exam';
import { LAB_SUMMARIES } from '../../content/labs/summaries';
import { findLessonSummary, getTrack } from '../../content/registry';
import { parseLessonRef, TRACK_IDS } from '../../content/schema';
import { EXAM_XP, scoreExam, studyPlan, verdict, type Axes } from '../../domain/exam';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useAppStore } from '../../store';
import type { ExamAttempt } from '../../store/persistSchema';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { PageHeader } from '../../ui/PageHeader';
import { SkillRadar } from './SkillRadar';

/** Stable option order per question, so the right answer is not always in the same place. */
function ordered(q: ExamQuestion) {
  const key = (s: string) => [...s].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381);
  return [...q.options].sort((a, b) => key(q.id + a.id) - key(q.id + b.id));
}

function Results({ attempt, previous, onRetake }: { attempt: ExamAttempt; previous?: ExamAttempt; onRetake: () => void }) {
  const axes = attempt.axes as Axes;
  const v = verdict(axes, attempt.overall);
  const plan = studyPlan(EXAM_QUESTIONS, { axes, overall: attempt.overall, correct: attempt.answers });
  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">Readiness verdict</h2>
          <Badge tone={v.tone}>{v.label}</Badge>
        </div>
        <p className="mt-1">
          Overall <strong>{attempt.overall}%</strong>
          {previous ? ` (previous attempt ${previous.overall}%)` : ''}. {v.summary}
        </p>
        <SkillRadar axes={axes} previous={previous?.axes as Axes | undefined} />
        <table className="mt-2 w-full text-sm">
          <caption className="sr-only">Score per track</caption>
          <thead>
            <tr className="text-left text-muted">
              <th scope="col" className="py-1">Track</th>
              <th scope="col" className="py-1 text-right">Score</th>
            </tr>
          </thead>
          <tbody>
            {TRACK_IDS.map((t) => (
              <tr key={t} className="border-t border-border">
                <th scope="row" className="py-1 text-left font-normal">{getTrack(t)?.title}</th>
                <td className="py-1 text-right font-mono">{axes[t]}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card>
        <h2 className="text-xl font-semibold">Your study plan</h2>
        {plan.length === 0 ? (
          <p className="mt-1">No weak areas below 70%. Keep sharp with the <Link className="text-accent underline" to="/labs">mini-labs</Link>.</p>
        ) : (
          <ol className="mt-2 space-y-3">
            {plan.map((item) => (
              <li key={item.trackId}>
                <p className="font-semibold">
                  {getTrack(item.trackId)?.title} <span className="font-mono text-sm text-muted">{item.score}%</span>
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                  {item.lessons.map((ref) => {
                    const pr = parseLessonRef(ref);
                    const l = pr ? findLessonSummary(pr.trackId, pr.lessonId) : undefined;
                    return l ? (
                      <li key={ref}>
                        <Link className="text-accent underline" to={`/tracks/${ref}`}>{l.title}</Link> <span className="text-muted">· Stage {l.stage}</span>
                      </li>
                    ) : null;
                  })}
                  {item.labs.map((id) => {
                    const lab = LAB_SUMMARIES.find((x) => x.id === id);
                    return lab ? (
                      <li key={id}>
                        <Link className="text-accent underline" to={`/labs/${id}`}>Mini-Lab {lab.letter}: {lab.title}</Link>
                      </li>
                    ) : null;
                  })}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <section aria-labelledby="review-h">
        <h2 id="review-h" className="mb-2 text-xl font-semibold">Answer review</h2>
        <ol className="space-y-2">
          {EXAM_QUESTIONS.map((q, i) => {
            const right = attempt.answers[q.id];
            return (
              <li key={q.id} className="rounded-lg border border-border bg-surface p-3 text-sm">
                <p className="flex items-start gap-2">
                  {right ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" aria-hidden="true" /> : <XCircle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />}
                  <span>
                    <span className="sr-only">{right ? 'Correct: ' : 'Incorrect: '}</span>
                    <span className="font-medium">{i + 1}. {getTrack(q.trackId)?.shortTitle}:</span> {q.scenario}
                  </span>
                </p>
                <p className="mt-1 pl-7">
                  <strong>Answer:</strong> {q.options.find((o) => o.id === q.correct)?.text} {q.explanation}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <Button variant="primary" onClick={onRetake}>Retake the exam</Button>
    </div>
  );
}

export default function ExamPage() {
  useDocumentTitle('Readiness Exam');
  const attempts = useAppStore((s) => s.exam.attempts);
  const recordExamAttempt = useAppStore((s) => s.recordExamAttempt);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [taking, setTaking] = useState(attempts.length === 0);
  const questions = useMemo(() => EXAM_QUESTIONS.map((q) => ({ q, options: ordered(q) })), []);
  const answered = Object.keys(answers).length;
  const latest = attempts[attempts.length - 1];
  const previous = attempts[attempts.length - 2];

  const submit = () => {
    const r = scoreExam(EXAM_QUESTIONS, answers);
    recordExamAttempt(
      { id: `exam-${Date.now()}`, takenAt: new Date().toISOString(), answers: r.correct, axes: r.axes, overall: r.overall },
      EXAM_XP,
    );
    setTaking(false);
    setAnswers({});
    window.scrollTo?.({ top: 0 });
  };

  return (
    <div>
      <PageHeader
        title="Production Readiness Exam"
        subtitle={`${EXAM_QUESTIONS.length} ShopStack scenarios, three per track. You get a six-axis skill radar, a readiness verdict and a study plan that links straight to the lessons and labs you need. Results stay in this browser and are included in your progress export.`}
      />
      {!taking && latest ? (
        <Results attempt={latest} previous={previous} onRetake={() => setTaking(true)} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (answered === EXAM_QUESTIONS.length) submit();
          }}
          className="space-y-4"
        >
          {questions.map(({ q, options }, i) => (
            <fieldset key={q.id} className="min-w-0 rounded-xl border border-border bg-surface p-4">
              <legend className="px-1 text-sm font-semibold text-muted">
                Question {i + 1} of {EXAM_QUESTIONS.length} · {getTrack(q.trackId)?.shortTitle}
              </legend>
              <p className="mb-2 [overflow-wrap:anywhere]">{q.scenario}</p>
              <div className="space-y-1">
                {options.map((o) => (
                  <label key={o.id} className="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg px-2 py-2 hover:bg-surface-2">
                    <input
                      type="radio"
                      name={q.id}
                      value={o.id}
                      checked={answers[q.id] === o.id}
                      onChange={() => setAnswers({ ...answers, [q.id]: o.id })}
                      className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-accent)]"
                    />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{o.text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="sticky bottom-20 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3 lg:bottom-4">
            <p className="flex-1 text-sm" aria-live="polite">
              {answered} of {EXAM_QUESTIONS.length} answered
            </p>
            {latest && (
              <Button variant="ghost" onClick={() => setTaking(false)}>
                Back to results
              </Button>
            )}
            <Button type="submit" variant="primary" disabled={answered < EXAM_QUESTIONS.length}>
              See my results
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
