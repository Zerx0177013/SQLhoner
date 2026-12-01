/**
 * Rendu Markdown minimal et sûr (aucun HTML injecté) pour les leçons et
 * les énoncés : titres, paragraphes, listes, tableaux, blocs de code,
 * citations, `code`, **gras**, *italique*, [liens](url).
 */
import type { ReactNode } from 'react';

type Block =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'code'; lang: string; text: string }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'quote'; text: string }
  | { kind: 'para'; text: string };

const splitRow = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'));

const isTableSep = (line: string | undefined): boolean => !!line && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
const LIST_RE = /^\s*([-*+]|\d+\.)\s+(.*)$/;

function parseBlocks(md: string): Block[] {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = /^\s*```(\w*)/.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i] ?? '')) body.push(lines[i++] ?? '');
      i++;
      blocks.push({ kind: 'code', lang: fence[1] ?? '', text: body.join('\n') });
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      blocks.push({ kind: 'heading', level: h[1]?.length ?? 1, text: h[2] ?? '' });
      i++;
      continue;
    }
    if (line.trim().startsWith('|') && isTableSep(lines[i + 1])) {
      const head = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) rows.push(splitRow(lines[i++] ?? ''));
      blocks.push({ kind: 'table', head, rows });
      continue;
    }
    const li = LIST_RE.exec(line);
    if (li) {
      const ordered = /\d/.test(li[1] ?? '');
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i] ?? '';
        const m = LIST_RE.exec(cur);
        if (m) items.push(m[2] ?? '');
        else if (cur.trim() && /^\s+/.test(cur) && items.length > 0) items[items.length - 1] += ' ' + cur.trim();
        else break;
        i++;
      }
      blocks.push({ kind: 'list', ordered, items });
      continue;
    }
    if (line.startsWith('>')) {
      const body: string[] = [];
      while (i < lines.length && (lines[i] ?? '').startsWith('>')) body.push((lines[i++] ?? '').replace(/^>\s?/, ''));
      blocks.push({ kind: 'quote', text: body.join(' ') });
      continue;
    }
    const body: string[] = [];
    while (i < lines.length) {
      const cur = lines[i] ?? '';
      if (!cur.trim() || /^\s*```/.test(cur) || /^#{1,6}\s/.test(cur) || LIST_RE.test(cur) || cur.startsWith('>')) break;
      if (cur.trim().startsWith('|') && isTableSep(lines[i + 1])) break;
      body.push(cur.trim());
      i++;
    }
    blocks.push({ kind: 'para', text: body.join(' ') });
  }
  return blocks;
}

const INLINE_RE = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(?<![\w*])\*([^*\s][^*]*?)\*(?!\w)|(?<!\w)_([^_\s][^_]*?)_(?!\w)/g;

function renderInline(text: string, keyPrefix = 'i'): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const key = `${keyPrefix}-${n++}`;
    if (m[1] !== undefined) out.push(<code key={key}>{m[1]}</code>);
    else if (m[2] !== undefined) out.push(<strong key={key}>{renderInline(m[2], key)}</strong>);
    else if (m[3] !== undefined) {
      const url = m[4] ?? '';
      const safe = /^(https?:|#|\/)/.test(url);
      out.push(
        safe ? (
          <a key={key} href={url} {...(url.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
            {renderInline(m[3], key)}
          </a>
        ) : (
          m[3]
        ),
      );
    } else if (m[5] !== undefined) out.push(<em key={key}>{renderInline(m[5], key)}</em>);
    else if (m[6] !== undefined) out.push(<em key={key}>{renderInline(m[6], key)}</em>);
    last = idx + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

interface MarkdownProps {
  source: string;
  /** Décalage des titres (1 → `#` devient `h2`). */
  headingOffset?: number;
  /** Ignore le premier titre `#` (déjà affiché par la page). */
  skipTitle?: boolean;
  className?: string;
}

export function Markdown({ source, headingOffset = 0, skipTitle = false, className }: MarkdownProps) {
  let blocks = parseBlocks(source);
  if (skipTitle && blocks[0]?.kind === 'heading' && blocks[0].level === 1) blocks = blocks.slice(1);
  return (
    <div className={['markdown', className].filter(Boolean).join(' ')}>
      {blocks.map((b, k) => {
        switch (b.kind) {
          case 'heading': {
            const level = Math.min(6, b.level + headingOffset);
            const Tag = `h${level}` as 'h1';
            return <Tag key={k}>{renderInline(b.text, `h${k}`)}</Tag>;
          }
          case 'code':
            return (
              <pre key={k} className="code-block">
                <code>{b.text}</code>
              </pre>
            );
          case 'table':
            return (
              <div key={k} className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      {b.head.map((c, j) => (
                        <th key={j} scope="col">
                          {renderInline(c, `t${k}h${j}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, ri) => (
                      <tr key={ri}>
                        {r.map((c, j) => (
                          <td key={j}>{renderInline(c, `t${k}r${ri}c${j}`)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'list': {
            const items = b.items.map((it, j) => <li key={j}>{renderInline(it, `l${k}-${j}`)}</li>);
            return b.ordered ? <ol key={k}>{items}</ol> : <ul key={k}>{items}</ul>;
          }
          case 'quote':
            return <blockquote key={k}>{renderInline(b.text, `q${k}`)}</blockquote>;
          case 'para':
            return <p key={k}>{renderInline(b.text, `p${k}`)}</p>;
        }
      })}
    </div>
  );
}
