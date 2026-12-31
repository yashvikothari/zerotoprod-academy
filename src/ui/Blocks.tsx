import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { ScrollArea } from './ScrollArea';
import type { Block } from '../content/schema';
import { CodeBlock } from './CodeBlock';
import { Inline } from './Inline';

const toneClass = {
  info: 'border-accent',
  warn: 'border-warning',
  success: 'border-success',
} as const;
const toneIcon = { info: Info, warn: AlertTriangle, success: CheckCircle2 } as const;
const toneText = { info: 'text-accent', warn: 'text-warning', success: 'text-success' } as const;

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </div>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'p':
      return (
        <p className="max-w-prose">
          <Inline text={block.text} />
        </p>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag
          className={`max-w-prose space-y-1.5 pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'}`}
        >
          {block.items.map((item, i) => (
            <li key={i}>
              <Inline text={item} />
            </li>
          ))}
        </Tag>
      );
    }
    case 'code':
      return (
        <CodeBlock
          code={block.code}
          lang={block.lang}
          caption={block.caption}
          destructive={block.destructive}
        />
      );
    case 'callout': {
      const Icon = toneIcon[block.tone];
      return (
        <div
          className={`max-w-prose rounded-lg border-l-4 bg-surface-2 p-3 ${toneClass[block.tone]}`}
        >
          <p className={`flex items-center gap-2 font-semibold ${toneText[block.tone]}`}>
            <Icon size={18} aria-hidden="true" />
            {block.title ??
              (block.tone === 'warn' ? 'Warning' : block.tone === 'success' ? 'Tip' : 'Note')}
          </p>
          <p className="mt-1">
            <Inline text={block.text} />
          </p>
        </div>
      );
    }
    case 'table':
      return (
        <ScrollArea
          label={`Table: ${block.headers.join(', ')}`}
          className="rounded-lg border border-border"
        >
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-2">
              <tr>
                {block.headers.map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-t border-border">
                  {row.map((cell, c) => (
                    <td key={c} className="px-3 py-2 align-top">
                      <Inline text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      );
  }
}
