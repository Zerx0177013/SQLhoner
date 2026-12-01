/**
 * Contenu pédagogique : exercices (YAML), leçons (Markdown) et fichiers SQL
 * des schémas. La lecture des fichiers passe par une `ContentSource` :
 * `import.meta.glob` dans le navigateur (browser.ts), `fs` dans Node (node.ts).
 */
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

// ---------------------------------------------------------------------------
// Source de contenu
// ---------------------------------------------------------------------------

/** Fichier de `content/`, chemin relatif en style POSIX (ex. `exercises/10-on-vs-where/on-vs-where-01.yaml`). */
export interface ContentFile {
  path: string;
  text: string;
}

/** Accès en lecture au dossier `content/`, quel que soit l'environnement. */
export interface ContentSource {
  /** Fichiers dont le chemin commence par `prefix`, triés par chemin. */
  list(prefix: string): Promise<ContentFile[]>;
  /** Contenu d'un fichier, ou `undefined` s'il n'existe pas. */
  read(path: string): Promise<string | undefined>;
}

/** Source en mémoire (tests, ou contenu déjà chargé). */
export function memoryContentSource(files: Record<string, string>): ContentSource {
  const entries = Object.entries(files)
    .map(([path, text]) => ({ path: path.replace(/^\/+/, ''), text }))
    .sort((a, b) => a.path.localeCompare(b.path));
  return {
    list: async (prefix) => entries.filter((f) => f.path.startsWith(prefix)),
    read: async (path) => entries.find((f) => f.path === path)?.text,
  };
}

// ---------------------------------------------------------------------------
// Programme
// ---------------------------------------------------------------------------

export const NOTIONS = [
  { id: '01-inner-join', titre: 'INNER JOIN' },
  { id: '02-multi-table', titre: 'Jointures sur 3 tables et plus' },
  { id: '03-left-right', titre: 'LEFT / RIGHT JOIN' },
  { id: '04-anti-join', titre: 'Anti-jointure' },
  { id: '05-semi-join', titre: 'Semi-jointure (EXISTS / IN)' },
  { id: '06-full-outer', titre: 'FULL OUTER JOIN' },
  { id: '07-self-join', titre: 'Auto-jointure' },
  { id: '08-cross-join', titre: 'CROSS JOIN' },
  { id: '09-non-equi', titre: 'Jointures non-équi' },
  { id: '10-on-vs-where', titre: 'Condition dans ON ou dans WHERE' },
  { id: '11-fan-out', titre: 'Fan-out : JOIN + GROUP BY' },
  { id: '12-using-natural', titre: 'USING et NATURAL JOIN' },
  { id: '13-lateral', titre: 'LATERAL et top-N par groupe' },
  { id: '14-combined', titre: 'Jointures combinées' },
] as const;

export type NotionId = (typeof NOTIONS)[number]['id'];

export const NOTION_IDS = NOTIONS.map((n) => n.id) as [NotionId, ...NotionId[]];

export function isNotionId(value: string): value is NotionId {
  return (NOTION_IDS as readonly string[]).includes(value);
}

export const DIFFICULTES = ['facile', 'moyen', 'difficile'] as const;
export type Difficulte = (typeof DIFFICULTES)[number];

// ---------------------------------------------------------------------------
// Exercices
// ---------------------------------------------------------------------------

const nonEmpty = z.string().trim().min(1);

/** Schéma exact d'un fichier `content/exercises/<notion>/<id>.yaml` (voir CLAUDE.md). */
export const exerciseSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'identifiant en minuscules, chiffres et tirets'),
  titre: nonEmpty,
  notion: z.enum(NOTION_IDS),
  difficulte: z.enum(DIFFICULTES),
  schema: z.string().regex(/^[a-z][a-z0-9_]*$/, 'nom de schéma invalide'),
  enonce: nonEmpty,
  ordre_important: z.boolean(),
  solution: nonEmpty,
  requete_piege: nonEmpty,
  indices: z.array(nonEmpty).min(1),
  explication: nonEmpty,
});

export type Exercise = z.infer<typeof exerciseSchema>;

export type ParseExerciseResult = { ok: true; exercise: Exercise } | { ok: false; errors: string[] };

const frenchErrors = z.locales.fr().localeError;

/**
 * Lit et valide un exercice. Si `path` est fourni, vérifie aussi que l'`id`
 * correspond au nom du fichier et la `notion` au dossier.
 */
export function parseExercise(text: string, path?: string): ParseExerciseResult {
  let data: unknown;
  try {
    data = parseYaml(text);
  } catch (err) {
    return { ok: false, errors: [`YAML invalide : ${err instanceof Error ? err.message : String(err)}`] };
  }
  const parsed = exerciseSchema.safeParse(data, { error: frenchErrors });
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => {
        const field = issue.path.length > 0 ? issue.path.join('.') : '(racine)';
        return `${field} : ${issue.message}`;
      }),
    };
  }
  const exercise = parsed.data;
  const errors: string[] = [];
  if (path) {
    const parts = path.split('/');
    const file = parts.at(-1) ?? '';
    const folder = parts.at(-2) ?? '';
    const base = file.replace(/\.ya?ml$/, '');
    if (base !== exercise.id) errors.push(`id : « ${exercise.id} » ne correspond pas au nom du fichier « ${file} »`);
    if (folder !== exercise.notion) {
      errors.push(`notion : « ${exercise.notion} » ne correspond pas au dossier « ${folder} »`);
    }
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, exercise };
}

export interface ContentError {
  path: string;
  errors: string[];
}

export interface LoadExercisesResult {
  /** Exercices valides, triés par notion puis par id. */
  exercises: Exercise[];
  /** Fichiers rejetés par la validation. */
  errors: ContentError[];
}

const notionRank = (id: string): number => NOTION_IDS.indexOf(id as NotionId);

/** Charge tous les exercices de `content/exercises/`. */
export async function loadExercises(source: ContentSource): Promise<LoadExercisesResult> {
  const files = (await source.list('exercises/')).filter((f) => /\.ya?ml$/.test(f.path));
  const schemas = new Set(await listSchemas(source));
  const exercises: Exercise[] = [];
  const errors: ContentError[] = [];
  const seen = new Map<string, string>();
  for (const file of files) {
    const res = parseExercise(file.text, file.path);
    if (!res.ok) {
      errors.push({ path: file.path, errors: res.errors });
      continue;
    }
    const ex = res.exercise;
    const fileErrors: string[] = [];
    if (!schemas.has(ex.schema)) {
      fileErrors.push(`schema : « ${ex.schema} » n'existe pas dans content/schemas/ (${[...schemas].join(', ') || 'aucun'})`);
    }
    const dup = seen.get(ex.id);
    if (dup) fileErrors.push(`id : « ${ex.id} » déjà utilisé par ${dup}`);
    if (fileErrors.length > 0) {
      errors.push({ path: file.path, errors: fileErrors });
      continue;
    }
    seen.set(ex.id, file.path);
    exercises.push(ex);
  }
  exercises.sort((a, b) => notionRank(a.notion) - notionRank(b.notion) || a.id.localeCompare(b.id, 'en', { numeric: true }));
  return { exercises, errors };
}

/** Regroupe les exercices par notion, dans l'ordre du programme (notions vides incluses). */
export function groupByNotion(exercises: Exercise[]): Map<NotionId, Exercise[]> {
  const map = new Map<NotionId, Exercise[]>(NOTION_IDS.map((id) => [id, []]));
  for (const ex of exercises) map.get(ex.notion)?.push(ex);
  return map;
}

// ---------------------------------------------------------------------------
// Leçons
// ---------------------------------------------------------------------------

export interface Lesson {
  notion: NotionId;
  /** Premier titre `# …` du fichier, sinon le titre de la notion. */
  titre: string;
  markdown: string;
}

/** Charge `content/lessons/<notion>.md`. Les fichiers dont le nom n'est pas une notion sont ignorés. */
export async function loadLessons(source: ContentSource): Promise<Lesson[]> {
  const files = (await source.list('lessons/')).filter((f) => f.path.endsWith('.md'));
  const lessons: Lesson[] = [];
  for (const file of files) {
    const notion = (file.path.split('/').at(-1) ?? '').replace(/\.md$/, '');
    if (!isNotionId(notion)) continue;
    const heading = /^#\s+(.+?)\s*$/m.exec(file.text)?.[1];
    lessons.push({ notion, titre: heading ?? NOTIONS[notionRank(notion)]?.titre ?? notion, markdown: file.text });
  }
  return lessons.sort((a, b) => notionRank(a.notion) - notionRank(b.notion));
}

export async function loadLesson(source: ContentSource, notion: NotionId): Promise<Lesson | undefined> {
  return (await loadLessons(source)).find((l) => l.notion === notion);
}

// ---------------------------------------------------------------------------
// Schémas
// ---------------------------------------------------------------------------

/** `visible` = seed.sql (Run), `hidden` = seed_hidden.sql (Submit). */
export type Dataset = 'visible' | 'hidden';

export const DATASET_FILES: Record<Dataset, string> = {
  visible: 'seed.sql',
  hidden: 'seed_hidden.sql',
};

/** Noms des schémas disponibles (dossiers de `content/schemas/` contenant un schema.sql). */
export async function listSchemas(source: ContentSource): Promise<string[]> {
  const files = await source.list('schemas/');
  const names = new Set<string>();
  for (const f of files) {
    const m = /^schemas\/([^/]+)\/schema\.sql$/.exec(f.path);
    if (m?.[1]) names.add(m[1]);
  }
  return [...names].sort();
}

/** SQL à exécuter pour obtenir une base : schema.sql puis un seul seed. */
export async function loadDatasetSql(source: ContentSource, schema: string, dataset: Dataset): Promise<string> {
  const schemaSql = await source.read(`schemas/${schema}/schema.sql`);
  if (schemaSql === undefined) throw new Error(`Schéma inconnu : content/schemas/${schema}/schema.sql introuvable.`);
  const seedFile = DATASET_FILES[dataset];
  const seedSql = await source.read(`schemas/${schema}/${seedFile}`);
  if (seedSql === undefined) throw new Error(`Données introuvables : content/schemas/${schema}/${seedFile}.`);
  return `${schemaSql}\n;\n${seedSql}`;
}

/** README.md du schéma (description des tables), pour l'interface. */
export async function loadSchemaReadme(source: ContentSource, schema: string): Promise<string | undefined> {
  return source.read(`schemas/${schema}/README.md`);
}
