import { useMemo, useState } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';
import { AlertTriangle, CheckCircle2, KeyRound, Plus, Trash2 } from 'lucide-react';
import {
  ATTRIBUTES,
  evaluateDesign,
  PRESET_DESIGNS,
  SAMPLE_ROWS,
  type Attr,
  type Design,
} from '../../sim/databases/normalization';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_NORMALIZATION_STATE, normalizationStateSchema } from './states';

const WIDGET_ID = 'normalization-lab';
const NF_LABEL = ['Not even 1NF', '1NF', '2NF', '3NF'] as const;

export default function NormalizationLab({ onInteract }: WidgetProps) {
  const [design, setDesign, reset] = useWidgetState<Design>(
    WIDGET_ID,
    normalizationStateSchema,
    DEFAULT_NORMALIZATION_STATE,
  );
  const result = useMemo(() => evaluateDesign(design), [design]);
  const [newName, setNewName] = useState('');

  const update = (d: Design) => {
    setDesign(d);
    onInteract();
  };
  const patchTable = (i: number, fn: (t: Design['tables'][number]) => Design['tables'][number]) =>
    update({ ...design, tables: design.tables.map((t, j) => (j === i ? fn(t) : t)) });

  const toggleColumn = (i: number, a: Attr) =>
    patchTable(i, (t) =>
      t.columns.includes(a)
        ? {
            ...t,
            columns: t.columns.filter((c) => c !== a),
            primaryKey: t.primaryKey.filter((c) => c !== a),
          }
        : { ...t, columns: ATTRIBUTES.filter((x) => x === a || t.columns.includes(x)) },
    );
  const toggleKey = (i: number, a: Attr) =>
    patchTable(i, (t) => ({
      ...t,
      columns: t.columns.includes(a)
        ? t.columns
        : ATTRIBUTES.filter((x) => x === a || t.columns.includes(x)),
      primaryKey: t.primaryKey.includes(a)
        ? t.primaryKey.filter((c) => c !== a)
        : ATTRIBUTES.filter((x) => x === a || t.primaryKey.includes(x)),
    }));

  const addTable = () => {
    const name =
      newName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/^[^a-z]+/, '') || `table_${design.tables.length + 1}`;
    if (design.tables.length >= 6 || design.tables.some((t) => t.name === name)) return;
    update({ ...design, tables: [...design.tables, { name, columns: [], primaryKey: [] }] });
    setNewName('');
  };

  const nf = result.normalForm;
  const summary = `${NF_LABEL[nf]}. ${result.issues.length} issues, ${result.anomalies.length} anomalies.${result.complete ? ' Design complete.' : ''}`;

  return (
    <WidgetFrame
      title="Normalization Lab"
      state={design}
      schema={normalizationStateSchema}
      onApply={update}
      onReset={reset}
      liveSummary={summary}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            The functional dependencies are fixed: order_id → order_date, customer_id; customer_id →
            email, city; product_id → name, price; (order_id, product_id) → qty.
          </li>
          <li>
            It checks 1NF, 2NF and 3NF only. BCNF and higher forms, NULL handling and real foreign
            key constraints are not modelled.
          </li>
          <li>
            Keeping unit_price on order lines on purpose (to freeze the price paid) is a valid
            real-world choice that this checker treats as a dependency on product_id.
          </li>
        </ul>
      }
    >
      <div className="space-y-5">
        <details className="rounded-lg border border-border p-2">
          <summary className="min-h-9 cursor-pointer text-sm font-medium">
            Sample data ({SAMPLE_ROWS.length} order lines)
          </summary>
          <ScrollArea label="Sample order lines" className="mt-2">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr>
                  {ATTRIBUTES.map((a) => (
                    <th key={a} scope="col" className="px-2 py-1">
                      {a}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SAMPLE_ROWS.map((r, i) => (
                  <tr key={i} className="border-t border-border">
                    {ATTRIBUTES.map((a) => (
                      <td key={a} className="px-2 py-1 whitespace-nowrap">
                        {String(r[a])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollArea>
        </details>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={design.atomic ? 'secondary' : 'primary'}
            size="sm"
            disabled={design.atomic}
            onClick={() => update({ ...design, atomic: true })}
          >
            {design.atomic ? 'Items split into rows' : 'Split items into one row per line (1NF)'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => update(PRESET_DESIGNS.sheet)}>
            Start over
          </Button>
          <Button size="sm" variant="ghost" onClick={() => update(PRESET_DESIGNS.third)}>
            Show a 3NF solution
          </Button>
        </div>
        {!design.atomic && (
          <p className="rounded-lg bg-surface-2 p-2 font-mono text-xs">
            items = &quot;SKU-101 x2, SKU-204 x1&quot;{' '}
            <span className="font-sans text-muted">(one cell holds a list)</span>
          </p>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          {design.tables.map((t, i) => (
            <fieldset key={`${t.name}-${i}`} className="rounded-lg border border-border p-3">
              <legend className="flex items-center gap-2 px-1 font-mono text-sm font-semibold">
                {t.name}
                <span className="font-sans text-xs font-normal text-muted">
                  {result.rowCounts[t.name] ?? 0} rows
                </span>
              </legend>
              <p className="mb-2 text-xs text-muted">
                Tap a column to include it. Tap the key icon to make it part of the primary key.
              </p>
              <ul className="space-y-1">
                {ATTRIBUTES.map((a) => {
                  const inTable = t.columns.includes(a);
                  const isKey = t.primaryKey.includes(a);
                  return (
                    <li key={a} className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-pressed={inTable}
                        onClick={() => toggleColumn(i, a)}
                        className={cn(
                          'min-h-9 flex-1 rounded-md border px-2 text-left font-mono text-xs',
                          inTable
                            ? 'border-accent bg-surface-2 text-text'
                            : 'border-dashed border-border text-muted',
                        )}
                      >
                        {inTable ? '✓ ' : '+ '}
                        {a}
                      </button>
                      <button
                        type="button"
                        aria-pressed={isKey}
                        aria-label={`${isKey ? 'Remove' : 'Add'} ${a} ${isKey ? 'from' : 'to'} the primary key of ${t.name}`}
                        onClick={() => toggleKey(i, a)}
                        className={cn(
                          'inline-flex h-9 w-9 items-center justify-center rounded-md border',
                          isKey ? 'border-warning text-warning' : 'border-border text-muted',
                        )}
                      >
                        <KeyRound size={14} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                <span>
                  PK: <code>{t.primaryKey.length ? `(${t.primaryKey.join(', ')})` : 'none'}</code>
                </span>
                {design.tables.length > 1 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete table ${t.name}`}
                    onClick={() =>
                      update({ ...design, tables: design.tables.filter((_, j) => j !== i) })
                    }
                    icon={<Trash2 size={14} aria-hidden="true" />}
                  />
                )}
              </div>
            </fieldset>
          ))}
        </div>

        {design.tables.length < 6 && (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addTable();
            }}
          >
            <label className="text-sm">
              <span className="block font-medium">New table name</span>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="customers"
                className="mt-1 min-h-11 rounded-lg border border-border-strong bg-bg px-3 font-mono"
              />
            </label>
            <Button type="submit" icon={<Plus size={16} aria-hidden="true" />}>
              Add table
            </Button>
          </form>
        )}

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">Your design satisfies</span>
            <Badge tone={nf === 3 ? 'success' : nf === 0 ? 'danger' : 'warning'}>
              {NF_LABEL[nf]}
            </Badge>
            {result.complete && (
              <span className="flex items-center gap-1 text-sm text-success">
                <CheckCircle2 size={16} aria-hidden="true" /> No columns lost and every table joins
                back.
              </span>
            )}
          </div>
          {result.issues.length > 0 && (
            <ul className="space-y-1 text-sm">
              {result.issues.map((x, i) => (
                <li key={i} className="flex gap-2">
                  <AlertTriangle
                    size={16}
                    className="mt-0.5 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <span>{x.message}</span>
                </li>
              ))}
            </ul>
          )}
          {result.anomalies.length > 0 && (
            <div>
              <p className="text-sm font-semibold">What goes wrong with this design</p>
              <ul className="mt-1 space-y-1 text-sm">
                {result.anomalies.map((a, i) => (
                  <li
                    key={i}
                    className="rounded-md border-l-4 border-danger bg-surface-2 px-2 py-1"
                  >
                    {a.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}
