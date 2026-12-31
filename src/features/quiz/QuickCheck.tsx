import type { LessonRef, Question } from '../../content/schema';
import { useAppStore } from '../../store';
import { QuestionView } from './QuestionView';

export function QuickCheck({
  lessonRef,
  questions,
}: {
  lessonRef: LessonRef;
  questions: Question[];
}) {
  const quiz = useAppStore((s) => s.lessons[lessonRef]?.quiz);
  const correct = questions.filter((q) => quiz?.[q.id]?.correct).length;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted" aria-live="polite">
        {correct} of {questions.length} answered correctly.
      </p>
      {questions.map((q, i) => (
        <QuestionView key={q.id} lessonRef={lessonRef} question={q} index={i} />
      ))}
    </div>
  );
}
