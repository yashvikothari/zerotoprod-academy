import { Link } from 'react-router';
import { CheckCircle2, FlaskConical } from 'lucide-react';
import { LAB_SUMMARIES } from '../../content/labs/summaries';
import { SYMPTOMS } from '../../content/stages';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useAppStore } from '../../store';
import { Badge } from '../../ui/Badge';
import { PageHeader } from '../../ui/PageHeader';
import { labDone } from '../stages/stageData';

export default function LabsPage() {
  useDocumentTitle('Production Mini-Labs');
  const awarded = useAppStore((s) => s.xp.awarded);
  return (
    <div>
      <PageHeader
        title="Production Mini-Labs"
        subtitle="Five realistic incidents that cross tracks. Investigate before you change anything: each lab spots the traps that make outages worse, gives three levels of hints, and ends with one first-principles question."
      />
      <ul className="grid gap-3 md:grid-cols-2">
        {LAB_SUMMARIES.map((lab) => {
          const done = labDone(awarded, lab.id);
          return (
            <li key={lab.id}>
              <Link
                to={`/labs/${lab.id}`}
                className="flex h-full flex-col gap-2 rounded-xl border border-border bg-surface p-4 hover:border-accent"
              >
                <span className="flex items-center gap-2">
                  <FlaskConical size={20} className="text-accent" aria-hidden="true" />
                  <span className="font-semibold">
                    Lab {lab.letter}: {lab.title}
                  </span>
                </span>
                <span className="text-sm text-muted">{lab.summary}</span>
                <span className="mt-auto flex flex-wrap items-center gap-2">
                  <Badge tone="accent">Stage {lab.stage}</Badge>
                  {lab.symptoms.map((s) => (
                    <Badge key={s}>{SYMPTOMS.find((m) => m.id === s)?.label ?? s}</Badge>
                  ))}
                  {done && (
                    <Badge tone="success">
                      <CheckCircle2 size={14} aria-hidden="true" /> Complete
                    </Badge>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
