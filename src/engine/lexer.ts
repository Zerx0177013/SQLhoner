/**
 * Découpage lexical minimal du SQL PostgreSQL : suffisant pour repérer les
 * instructions, les mots-clés et la profondeur de parenthèses, en ignorant
 * correctement les commentaires, chaînes, identifiants entre guillemets et
 * chaînes dollar (`$$…$$`, `$tag$…$tag$`).
 */

export type TokenKind = 'word' | 'quoted_ident' | 'string' | 'number' | 'punct' | 'param';

export interface Token {
  kind: TokenKind;
  /** Texte exact dans la source. */
  text: string;
  /** Mot-clé en majuscules pour `word`, sinon le texte tel quel. */
  upper: string;
  /** Index 0-based du premier caractère. */
  start: number;
  /** Index 0-based juste après le dernier caractère. */
  end: number;
  /** Profondeur de parenthèses au moment du token (avant lui pour `(`). */
  depth: number;
}

const isIdentStart = (c: string): boolean => /[A-Za-z_\u0080-￿]/.test(c);
const isIdentPart = (c: string): boolean => /[A-Za-z0-9_$\u0080-￿]/.test(c);
const isDigit = (c: string): boolean => c >= '0' && c <= '9';

/** Renvoie les tokens significatifs (commentaires et blancs exclus). */
export function tokenize(sql: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let depth = 0;
  const n = sql.length;
  const push = (kind: TokenKind, start: number, end: number, d = depth): void => {
    const text = sql.slice(start, end);
    tokens.push({ kind, text, upper: kind === 'word' ? text.toUpperCase() : text, start, end, depth: d });
  };

  while (i < n) {
    const c = sql.charAt(i);
    const next = sql.charAt(i + 1);

    if (/\s/.test(c)) {
      i++;
      continue;
    }
    // Commentaire ligne
    if (c === '-' && next === '-') {
      const nl = sql.indexOf('\n', i);
      i = nl === -1 ? n : nl + 1;
      continue;
    }
    // Commentaire bloc (imbricable en PostgreSQL)
    if (c === '/' && next === '*') {
      let level = 1;
      i += 2;
      while (i < n && level > 0) {
        if (sql.startsWith('/*', i)) {
          level++;
          i += 2;
        } else if (sql.startsWith('*/', i)) {
          level--;
          i += 2;
        } else i++;
      }
      continue;
    }
    // Chaîne : '…', E'…', B'…', X'…', N'…', U&'…'
    const prefixMatch = /^(?:[EeBbXxNn]|[Uu]&)'/.exec(sql.slice(i, i + 3));
    if (c === "'" || prefixMatch) {
      const start = i;
      const backslashEscapes = prefixMatch !== null && /^[Ee]/.test(prefixMatch[0]);
      i += prefixMatch ? prefixMatch[0].length : 1;
      while (i < n) {
        const ch = sql.charAt(i);
        if (backslashEscapes && ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === "'") {
          if (sql.charAt(i + 1) === "'") {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      push('string', start, Math.min(i, n));
      continue;
    }
    // Identifiant entre guillemets (U&"…" inclus)
    if (c === '"' || ((c === 'U' || c === 'u') && next === '&' && sql.charAt(i + 2) === '"')) {
      const start = i;
      i += c === '"' ? 1 : 3;
      while (i < n) {
        if (sql.charAt(i) === '"') {
          if (sql.charAt(i + 1) === '"') {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      push('quoted_ident', start, Math.min(i, n));
      continue;
    }
    // Chaîne dollar ou paramètre $1
    if (c === '$') {
      const tag = /^\$(?:[A-Za-z_\u0080-￿][A-Za-z0-9_\u0080-￿]*)?\$/.exec(sql.slice(i));
      if (tag) {
        const start = i;
        const close = sql.indexOf(tag[0], i + tag[0].length);
        i = close === -1 ? n : close + tag[0].length;
        push('string', start, i);
        continue;
      }
      if (isDigit(next)) {
        const start = i;
        i++;
        while (i < n && isDigit(sql.charAt(i))) i++;
        push('param', start, i);
        continue;
      }
    }
    if (isIdentStart(c)) {
      const start = i;
      while (i < n && isIdentPart(sql.charAt(i))) i++;
      push('word', start, i);
      continue;
    }
    if (isDigit(c) || (c === '.' && isDigit(next))) {
      const start = i;
      const m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(sql.slice(i));
      i += m ? m[0].length : 1;
      push('number', start, i);
      continue;
    }
    if (c === '(') {
      push('punct', i, i + 1, depth);
      depth++;
      i++;
      continue;
    }
    if (c === ')') {
      depth = Math.max(0, depth - 1);
      push('punct', i, i + 1, depth);
      i++;
      continue;
    }
    // Opérateurs : on regroupe les caractères d'opérateur consécutifs.
    if (/[+\-*/<>=~!@#%^&|`?]/.test(c)) {
      const start = i;
      while (i < n && /[+\-*/<>=~!@#%^&|`?]/.test(sql.charAt(i)) && !sql.startsWith('--', i) && !sql.startsWith('/*', i)) i++;
      push('punct', start, Math.max(i, start + 1));
      if (i === start) i++;
      continue;
    }
    push('punct', i, i + 1);
    i++;
  }
  return tokens;
}

/** Découpe une liste de tokens en instructions (séparées par `;`). */
export function splitStatements(tokens: Token[]): Token[][] {
  const statements: Token[][] = [];
  let current: Token[] = [];
  for (const t of tokens) {
    if (t.kind === 'punct' && t.text === ';') {
      if (current.length > 0) statements.push(current);
      current = [];
    } else current.push(t);
  }
  if (current.length > 0) statements.push(current);
  return statements;
}

/**
 * Vrai si l'instruction a un `ORDER BY` au niveau principal (hors
 * sous-requêtes, CTE et fonctions de fenêtre).
 */
export function hasTopLevelOrderBy(statement: Token[]): boolean {
  for (let k = 0; k + 1 < statement.length; k++) {
    const a = statement[k];
    const b = statement[k + 1];
    if (a && b && a.depth === 0 && a.upper === 'ORDER' && b.upper === 'BY') return true;
  }
  return false;
}
