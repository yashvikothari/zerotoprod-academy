import { useState } from 'react';
import { Link } from 'react-router';
import { SYMPTOMS } from '../../content/stages';
import type { SymptomId } from '../../content/schema';
import { Badge } from '../../ui/Badge';
import { cn } from '../../ui/cn';
import { symptomHits } from './stageData';

/** Symptom Quick-Jump: pick what you are seeing, get the lessons and labs that explain it. */
export function SymptomJump() {
  const [active, setActive] = useState<SymptomId | null>(null);
  const hits = active ? symptomHits(active) : [];
  const meta = SYMPTOMS.find((s) => s.id === active);
  return (
    <section aria-labelledby="symptom-heading" className="rounded-xl border border-border bg-surface p-4">
      <h2 id="symptom-heading" className="font-semibold">
        Symptom Quick-Jump
      </h2>
      <p className="mt-1 text-sm text-muted">Seeing something in production? Jump straight to what explains it.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {SYMPTOMS.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              aria-pressed={active === s.id}
              onClick={() => setActive(active === s.id ? null : s.id)}
              className={cn(
                'min-h-11 rounded-full border px-3 text-sm',
                active === s.id ? 'border-accent bg-accent text-on-accent' : 'border-border-strong hover:bg-surface-2',
              )}
            >
              {s.label}
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite">
        {meta && (
          <div className="mt-3">
            <p className="text-sm text-muted">{meta.hint}</p>
            <ul className="mt-2 space-y-1" aria-label={`Lessons and labs for ${meta.label}`}>
              {hits.map((h) => (
                <li key={h.kind + h.id} className="flex flex-wrap items-center gap-2">
                  <Link className="text-accent underline" to={h.href}>
                    {h.title}
                  </Link>
                  <Badge>Stage {h.stage}</Badge>
                  <span className="text-xs text-muted">{h.meta}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
