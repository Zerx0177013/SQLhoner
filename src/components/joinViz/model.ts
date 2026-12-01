/**
 * Modèle de la visualisation des jointures : deux petites tables, une
 * condition, et le calcul (en TypeScript, sans PGlite) des lignes du
 * résultat et des lignes gardées / perdues de chaque côté.
 */
import type { NotionId } from '../../engine/index.ts';

export type Cell = string | number | null;

export interface VizTable {
  name: string;
  alias: string;
  columns: string[];
  rows: Cell[][];
}

export type JoinMode = 'inner' | 'left' | 'right' | 'full' | 'anti' | 'semi' | 'cross';

export interface Scenario {
  id: string;
  label: string;
  mode: JoinMode;
  sql: string;
  left: VizTable;
  right: VizTable;
  /** Condition de jointure (ignorée pour CROSS). */
  on(l: Cell[], r: Cell[]): boolean;
  note: string;
}

export interface ResultRow {
  /** Index de la ligne de gauche, ou null (complétée par des NULL). */
  li: number | null;
  ri: number | null;
  cells: Cell[];
}

export interface JoinResult {
  columns: string[];
  rows: ResultRow[];
  /** `true` si la ligne source apparaît dans le résultat. */
  leftKept: boolean[];
  rightKept: boolean[];
  /** La table de droite ne sert que de filtre (anti / semi). */
  rightIsFilter: boolean;
}

const eq = (a: Cell | undefined, b: Cell | undefined): boolean => a !== null && b !== null && a !== undefined && a === b;

export function computeJoin(s: Scenario): JoinResult {
  const { left, right, mode } = s;
  const nl = left.rows.length;
  const nr = right.rows.length;
  const match = (i: number, j: number) => mode === 'cross' || s.on(left.rows[i] ?? [], right.rows[j] ?? []);
  const qual = (t: VizTable) => t.columns.map((c) => `${t.alias}.${c}`);
  const nullsL = left.columns.map(() => null);
  const nullsR = right.columns.map(() => null);

  if (mode === 'anti' || mode === 'semi') {
    const rows: ResultRow[] = [];
    const leftKept = new Array<boolean>(nl).fill(false);
    for (let i = 0; i < nl; i++) {
      const has = Array.from({ length: nr }, (_, j) => j).some((j) => match(i, j));
      if (has === (mode === 'semi')) {
        rows.push({ li: i, ri: null, cells: [...(left.rows[i] ?? [])] });
        leftKept[i] = true;
      }
    }
    return { columns: qual(left), rows, leftKept, rightKept: new Array<boolean>(nr).fill(false), rightIsFilter: true };
  }

  const rows: ResultRow[] = [];
  const leftKept = new Array<boolean>(nl).fill(false);
  const rightKept = new Array<boolean>(nr).fill(false);
  for (let i = 0; i < nl; i++) {
    for (let j = 0; j < nr; j++) {
      if (match(i, j)) {
        rows.push({ li: i, ri: j, cells: [...(left.rows[i] ?? []), ...(right.rows[j] ?? [])] });
        leftKept[i] = true;
        rightKept[j] = true;
      }
    }
    if (!leftKept[i] && (mode === 'left' || mode === 'full')) {
      rows.push({ li: i, ri: null, cells: [...(left.rows[i] ?? []), ...nullsR] });
      leftKept[i] = true;
    }
  }
  if (mode === 'right' || mode === 'full') {
    for (let j = 0; j < nr; j++) {
      if (!rightKept[j]) {
        rows.push({ li: null, ri: j, cells: [...nullsL, ...(right.rows[j] ?? [])] });
        rightKept[j] = true;
      }
    }
  }
  return { columns: [...qual(left), ...qual(right)], rows, leftKept, rightKept, rightIsFilter: false };
}

// ---------------------------------------------------------------------------
// Données des scénarios
// ---------------------------------------------------------------------------

const authors: VizTable = {
  name: 'authors',
  alias: 'a',
  columns: ['id', 'name'],
  rows: [
    [1, 'Hugo'],
    [2, 'Sand'],
    [3, 'Zola'],
  ],
};

const books: VizTable = {
  name: 'books',
  alias: 'b',
  columns: ['id', 'title', 'author_id'],
  rows: [
    [10, 'Les Misérables', 1],
    [11, 'La Mare au diable', 2],
    [12, 'Notre-Dame de Paris', 1],
    [13, 'Manuscrit anonyme', null],
  ],
};

const bookOfAuthor = (l: Cell[], r: Cell[]) => eq(r[2], l[0]);

const employees = (alias: string): VizTable => ({
  name: 'employees',
  alias,
  columns: ['id', 'name', 'manager_id'],
  rows: [
    [1, 'Alice', null],
    [2, 'Bob', 1],
    [3, 'Chloé', 1],
    [4, 'David', 2],
  ],
});

export const SCENARIOS: Scenario[] = [
  {
    id: 'inner',
    label: 'INNER',
    mode: 'inner',
    sql: 'FROM authors a\nJOIN books b ON b.author_id = a.id',
    left: authors,
    right: books,
    on: bookOfAuthor,
    note: 'Seules les paires qui vérifient la condition sont gardées. Zola (aucun livre) et le manuscrit (author_id NULL) sont perdus.',
  },
  {
    id: 'left',
    label: 'LEFT',
    mode: 'left',
    sql: 'FROM authors a\nLEFT JOIN books b ON b.author_id = a.id',
    left: authors,
    right: books,
    on: bookOfAuthor,
    note: 'Toutes les lignes de gauche sont gardées. Zola apparaît une fois, complété par des NULL. Le manuscrit reste perdu.',
  },
  {
    id: 'right',
    label: 'RIGHT',
    mode: 'right',
    sql: 'FROM authors a\nRIGHT JOIN books b ON b.author_id = a.id',
    left: authors,
    right: books,
    on: bookOfAuthor,
    note: 'Toutes les lignes de droite sont gardées : le manuscrit apparaît avec des NULL côté auteur. Zola est perdu.',
  },
  {
    id: 'full',
    label: 'FULL',
    mode: 'full',
    sql: 'FROM authors a\nFULL JOIN books b ON b.author_id = a.id',
    left: authors,
    right: books,
    on: bookOfAuthor,
    note: 'Rien n’est perdu : Zola est complété à droite, le manuscrit à gauche.',
  },
  {
    id: 'anti',
    label: 'Anti-jointure',
    mode: 'anti',
    sql: 'FROM authors a\nWHERE NOT EXISTS (\n  SELECT 1 FROM books b WHERE b.author_id = a.id)',
    left: authors,
    right: books,
    on: bookOfAuthor,
    note: 'On garde les auteurs qui n’ont aucune correspondance : seulement Zola. books ne sert qu’à tester l’existence.',
  },
  {
    id: 'semi',
    label: 'Semi-jointure',
    mode: 'semi',
    sql: 'FROM authors a\nWHERE EXISTS (\n  SELECT 1 FROM books b WHERE b.author_id = a.id)',
    left: authors,
    right: books,
    on: bookOfAuthor,
    note: 'Chaque auteur ayant au moins un livre apparaît une seule fois : Hugo n’est pas doublé malgré ses deux livres (contrairement au JOIN).',
  },
  {
    id: 'cross',
    label: 'CROSS',
    mode: 'cross',
    sql: 'FROM sizes s\nCROSS JOIN colors c',
    left: { name: 'sizes', alias: 's', columns: ['size'], rows: [['S'], ['M'], ['L']] },
    right: { name: 'colors', alias: 'c', columns: ['color'], rows: [['rouge'], ['bleu']] },
    on: () => true,
    note: 'Aucune condition : chaque ligne de gauche est associée à chaque ligne de droite (3 × 2 = 6 lignes).',
  },
  {
    id: 'self',
    label: 'Auto-jointure',
    mode: 'inner',
    sql: 'FROM employees e\nJOIN employees m ON e.manager_id = m.id',
    left: employees('e'),
    right: employees('m'),
    on: (l, r) => eq(l[2], r[0]),
    note: 'La même table joue deux rôles (employé e, manager m). Alice n’a pas de manager : elle est perdue côté e. Chloé et David ne managent personne : perdus côté m.',
  },
  {
    id: 'nonequi',
    label: 'Non-équi',
    mode: 'left',
    sql: 'FROM parcels p\nLEFT JOIN rates r\n  ON p.weight BETWEEN r.min_kg AND r.max_kg',
    left: {
      name: 'parcels',
      alias: 'p',
      columns: ['id', 'weight'],
      rows: [
        [1, 0.5],
        [2, 2],
        [3, 5],
        [4, 7],
      ],
    },
    right: {
      name: 'rates',
      alias: 'r',
      columns: ['min_kg', 'max_kg', 'price'],
      rows: [
        [0, 2, 5],
        [2.01, 5, 8],
        [5.01, null, 12],
      ],
    },
    on: (l, r) => {
      const w = l[1];
      const lo = r[0];
      const hi = r[1];
      return typeof w === 'number' && typeof lo === 'number' && typeof hi === 'number' && w >= lo && w <= hi;
    },
    note: 'La condition est un intervalle (bornes incluses). Le colis 4 ne trouve aucune tranche : 7 <= NULL n’est pas vrai, la dernière tranche sans plafond ne correspond à rien.',
  },
];

const DEFAULT_BY_NOTION: Record<NotionId, string> = {
  '01-inner-join': 'inner',
  '02-multi-table': 'inner',
  '03-left-right': 'left',
  '04-anti-join': 'anti',
  '05-semi-join': 'semi',
  '06-full-outer': 'full',
  '07-self-join': 'self',
  '08-cross-join': 'cross',
  '09-non-equi': 'nonequi',
  '10-on-vs-where': 'left',
  '11-fan-out': 'inner',
  '12-using-natural': 'inner',
  '13-lateral': 'left',
  '14-combined': 'inner',
};

export function defaultScenario(notion: NotionId): string {
  return DEFAULT_BY_NOTION[notion];
}
