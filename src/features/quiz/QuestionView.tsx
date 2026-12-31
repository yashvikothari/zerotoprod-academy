import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Lightbulb, XCircle } from 'lucide-react';
import type { LessonRef, Question } from '../../content/schema';
import { questionXp } from '../../domain/xp';
import { useAppStore } from '../../store';
import { Blocks } from '../../ui/Blocks';
import { Button } from '../../ui/Button';
import { Inline } from '../../ui/Inline';
import { cn } from '../../ui/cn';
import { initialAnswer, isAnswerComplete, isCorrect, type Answer } from './evaluate';

const HINT_LABEL = ['Nudge', 'Concept', 'Near-answer'] as const;

export function QuestionView({
  lessonRef,
  question,
  index,
}: {
  lessonRef: LessonRef;
  question: Question;
  index: number;
}) {
  const record = useAppStore((s) => s.lessons[lessonRef]?.quiz[question.id]);
  const submitAnswer = useAppStore((s) => s.submitAnswer);
  const revealHint = useAppStore((s) => s.revealHint);
  const [answer, setAnswer] = useState<Answer>(() => initialAnswer(question));
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(
    record?.correct ? 'correct' : null,
  );
  const [showExplanation, setShowExplanation] = useState(false);
  const groupId = useId();
  const solved = !!record?.correct;
  const hintsUsed = record?.hintsUsed ?? 0;

  const submit = () => {
    const ok = isCorrect(question, answer);
    submitAnswer(lessonRef, question.id, ok);
    setFeedback(ok ? 'correct' : 'incorrect');
  };

  const promptId = `${groupId}-prompt`;

  return (
    <fieldset className="rounded-xl border border-border bg-surface p-4" aria-labelledby={promptId}>
      <div id={promptId} className="flex gap-2">
        <span className="font-mono font-semibold text-accent">Q{index + 1}.</span>
        <div className="min-w-0 flex-1">
          <Blocks blocks={question.prompt} />
        </div>
      </div>

      <div className="mt-3">
        {question.type === 'single' && answer.type === 'single' && (
          <div role="radiogroup" aria-labelledby={promptId} className="space-y-2">
            {question.options.map((o) => (
              <label
                key={o.id}
                className={cn(
                  'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3',
                  answer.value === o.id ? 'border-accent bg-surface-2' : 'border-border',
                  solved && 'cursor-default',
                )}
              >
                <input
                  type="radio"
                  name={groupId}
                  className="mt-1 h-4 w-4 accent-[var(--accent)]"
                  checked={answer.value === o.id}
                  disabled={solved}
                  onChange={() => setAnswer({ type: 'single', value: o.id })}
                />
                <span className="min-w-0 break-words">
                  <Inline text={o.text} />
                </span>
              </label>
            ))}
          </div>
        )}

        {question.type === 'multi' && answer.type === 'multi' && (
          <div className="space-y-2">
            <p className="text-sm text-muted">Select all that apply.</p>
            {question.options.map((o) => {
              const checked = answer.value.includes(o.id);
              return (
                <label
                  key={o.id}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3',
                    checked ? 'border-accent bg-surface-2' : 'border-border',
                  )}
                >
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-[var(--accent)]"
                    checked={checked}
                    disabled={solved}
                    onChange={(e) =>
                      setAnswer({
                        type: 'multi',
                        value: e.target.checked
                          ? [...answer.value, o.id]
                          : answer.value.filter((v) => v !== o.id),
                      })
                    }
                  />
                  <span className="min-w-0 break-words">
                    <Inline text={o.text} />
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {question.type === 'order' && answer.type === 'order' && (
          <ol className="space-y-2">
            {answer.value.map((id, i) => {
              const item = question.items.find((x) => x.id === id);
              const move = (dir: -1 | 1) => {
                const next = [...answer.value];
                const j = i + dir;
                [next[i], next[j]] = [next[j] as string, next[i] as string];
                setAnswer({ type: 'order', value: next });
              };
              return (
                <li
                  key={id}
                  className="flex items-center gap-2 rounded-lg border border-border p-2"
                >
                  <span className="w-6 text-center font-mono text-sm text-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <Inline text={item?.text ?? id} />
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move "${item?.text ?? id}" up`}
                    disabled={solved || i === 0}
                    onClick={() => move(-1)}
                    icon={<ArrowUp size={16} aria-hidden="true" />}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move "${item?.text ?? id}" down`}
                    disabled={solved || i === answer.value.length - 1}
                    onClick={() => move(1)}
                    icon={<ArrowDown size={16} aria-hidden="true" />}
                  />
                </li>
              );
            })}
          </ol>
        )}

        {question.type === 'numeric' && answer.type === 'numeric' && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`${groupId}-num`} className="sr-only">
              Your answer{question.unit ? ` in ${question.unit}` : ''}
            </label>
            <input
              id={`${groupId}-num`}
              inputMode="decimal"
              value={answer.value}
              disabled={solved}
              onChange={(e) => setAnswer({ type: 'numeric', value: e.target.value })}
              className="min-h-11 w-40 rounded-lg border border-border-strong bg-bg px-3 font-mono"
            />
            {question.unit && <span className="text-muted">{question.unit}</span>}
          </div>
        )}
      </div>

      {hintsUsed > 0 && (
        <ol className="mt-3 space-y-2">
          {question.hints.slice(0, hintsUsed).map((h, i) => (
            <li
              key={i}
              className="flex gap-2 rounded-lg border-l-4 border-warning bg-surface-2 p-2 text-sm"
            >
              <Lightbulb size={16} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
              <span className="min-w-0">
                <strong>
                  Hint {i + 1} · {HINT_LABEL[i]}:
                </strong>{' '}
                {h}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!solved && (
          <Button variant="primary" onClick={submit} disabled={!isAnswerComplete(answer)}>
            {feedback === 'incorrect' ? 'Try again' : 'Check answer'}
          </Button>
        )}
        {!solved && hintsUsed < 3 && (
          <Button
            onClick={() => revealHint(lessonRef, question.id)}
            icon={<Lightbulb size={16} aria-hidden="true" />}
          >
            Show hint {hintsUsed + 1} of 3
          </Button>
        )}
        {!solved && hintsUsed === 0 && (
          <span className="text-xs text-muted">Hints cost 5 XP each on a first-try answer.</span>
        )}
      </div>

      <div aria-live="polite" className="mt-3">
        {feedback === 'correct' && (
          <div className="rounded-lg border border-success p-3">
            <p className="flex items-center gap-2 font-semibold text-success">
              <CheckCircle2 size={18} aria-hidden="true" /> Correct
              {record?.firstTryCorrect && (
                <span className="text-sm font-normal text-muted">
                  +{questionXp(record.hintsUsed)} XP, first try
                </span>
              )}
            </p>
            <div className="mt-2">
              <Blocks blocks={question.explanation} />
            </div>
          </div>
        )}
        {feedback === 'incorrect' && !solved && (
          <div className="rounded-lg border border-danger p-3">
            <p className="flex items-center gap-2 font-semibold text-danger">
              <XCircle size={18} aria-hidden="true" /> Not quite. Change your answer and try again,
              or take a hint.
            </p>
            {showExplanation ? (
              <div className="mt-2">
                <Blocks blocks={question.explanation} />
              </div>
            ) : (
              <button
                type="button"
                className="mt-2 min-h-9 text-sm text-accent underline"
                onClick={() => setShowExplanation(true)}
              >
                Show the explanation
              </button>
            )}
          </div>
        )}
      </div>
    </fieldset>
  );
}
