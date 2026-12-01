/**
 * Vérifie les exercices avec le moteur du site (run.ts + compare.ts).
 *
 *   npx tsx scripts/verify-exercises.ts               tous les exercices
 *   npx tsx scripts/verify-exercises.ts 10-on-vs-where   une notion
 *   npx tsx scripts/verify-exercises.ts on-vs-where-01   un exercice
 *
 * Code de sortie : 0 si aucun exercice rejeté, 1 sinon.
 */
import { isNotionId, loadExercises, loadLessons, NOTION_IDS, verifyExercise } from '../src/engine/index.ts';
import type { QuerySummary, VerifyReport } from '../src/engine/index.ts';
import { createNodeEngine } from '../src/engine/node.ts';
import { formatTable } from './format.ts';

const filter = process.argv[2];
if (filter === '--help' || filter === '-h') {
  console.log('Usage : npx tsx scripts/verify-exercises.ts [notion|id]');
  process.exit(0);
}

const engine = createNodeEngine();
let exitCode = 0;

const summary = (q: QuerySummary): string => (q.ok ? `OK (${q.rowCount} l.)` : 'ERREUR');

try {
  const { exercises, errors } = await loadExercises(engine.source);
  const lessons = await loadLessons(engine.source);

  const matches = (id: string, notion: string): boolean => !filter || filter === id || filter === notion;
  const selected = exercises.filter((e) => matches(e.id, e.notion));
  const invalid = errors.filter((e) => {
    if (!filter) return true;
    const parts = e.path.split('/');
    return parts.at(-2) === filter || (parts.at(-1) ?? '').replace(/\.ya?ml$/, '') === filter;
  });

  if (selected.length === 0 && invalid.length === 0) {
    if (!filter) {
      console.log('Aucun exercice trouvé dans content/exercises/ : rien à vérifier.');
    } else if (isNotionId(filter)) {
      console.log(`Aucun exercice dans content/exercises/${filter}/ : rien à vérifier.`);
    } else {
      console.error(`Aucun exercice ni notion ne correspond à « ${filter} ».`);
      console.error(`Notions : ${NOTION_IDS.join(', ')}`);
      exitCode = 1;
    }
  } else {
    console.log(`Vérification de ${selected.length + invalid.length} exercice(s)${filter ? ` (filtre : ${filter})` : ''}…\n`);
    const reports: VerifyReport[] = [];
    for (const ex of selected) {
      const lesson = lessons.find((l) => l.notion === ex.notion);
      reports.push(await verifyExercise(engine, ex, lesson));
    }

    const rows: string[][] = reports.map((r) => [
      r.id,
      summary(r.solutionVisible),
      summary(r.solutionHidden),
      r.trapVisible.ok ? (r.trapDiffers ? `piège OK (${r.trapVisible.rowCount} l.)` : `IDENTIQUE (${r.trapVisible.rowCount} l.)`) : 'ERREUR',
      r.ok ? 'OK' : `REJETÉ (${[...new Set(r.issues.map((i) => i.rule))].join(', ')})`,
    ]);
    for (const e of invalid) rows.push([e.path, '-', '-', '-', 'REJETÉ (format invalide)']);
    console.log(formatTable(['id', 'solution visible', 'solution cachée', 'piège (visible)', 'statut'], rows));

    const rejected = reports.filter((r) => !r.ok);
    if (rejected.length > 0 || invalid.length > 0) {
      console.log('\nDétail des rejets :');
      for (const r of rejected) {
        console.log(`\n- ${r.id} (${r.notion})`);
        for (const i of r.issues) console.log(`  * [${i.rule}${i.dataset ? `, ${i.dataset}` : ''}] ${i.message}`);
      }
      for (const e of invalid) {
        console.log(`\n- ${e.path}`);
        for (const msg of e.errors) console.log(`  * [format] ${msg}`);
      }
    }
    const okCount = reports.filter((r) => r.ok).length;
    const total = reports.length + invalid.length;
    console.log(`\nTotal : ${okCount}/${total} OK, ${total - okCount} rejeté(s).`);
    if (okCount !== total) exitCode = 1;
  }
} catch (err) {
  console.error(err instanceof Error ? (err.stack ?? err.message) : String(err));
  exitCode = 1;
} finally {
  await engine.close();
}
process.exit(exitCode);
