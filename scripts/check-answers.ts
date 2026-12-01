/**
 * Soumet des réponses d'étudiant (bonnes ou fausses) aux exercices, comme le
 * bouton Submit, et signale celles dont le verdict n'est pas celui attendu.
 *
 * Usage : npm run answers [-- tests/answers/lot2.ts ...]   (défaut : tout tests/answers/)
 * Format d'un fichier : export default { '<id>': [{ label, sql, expect: 'pass' | 'fail' }] }
 * Code de sortie 1 si au moins un verdict est inattendu.
 */
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadExercises, submitExercise } from '../src/engine/index.ts';
import { createNodeEngine } from '../src/engine/node.ts';

type Case = { label: string; sql: string; expect: 'pass' | 'fail' };

const dir = resolve(import.meta.dirname, '..', 'tests', 'answers');
const files = process.argv.slice(2).length
  ? process.argv.slice(2).map((f) => resolve(f))
  : readdirSync(dir).filter((f) => f.endsWith('.ts')).sort().map((f) => join(dir, f));

const engine = createNodeEngine();
const { exercises } = await loadExercises(engine.source);
let bad = 0;
let total = 0;
for (const file of files) {
  const cases = (await import(pathToFileURL(file).href)).default as Record<string, Case[]>;
  for (const [id, list] of Object.entries(cases)) {
    const ex = exercises.find((e) => e.id === id);
    if (!ex) { console.log(`XX ${id} : exercice introuvable (${file})`); bad++; continue; }
    for (const c of list) {
      total++;
      const r = await submitExercise(engine, ex, c.sql);
      if ((c.expect === 'pass') === r.ok) continue;
      bad++;
      const where = !r.visible.ok ? 'visible' : 'caché';
      console.log(`XX ${id} | ${c.label} | attendu=${c.expect} obtenu=${r.ok ? 'pass' : 'fail'} (${where})`);
    }
  }
}
await engine.close();
console.log(`${total} réponse(s) testée(s), ${bad} verdict(s) inattendu(s).`);
process.exit(bad ? 1 : 0);
