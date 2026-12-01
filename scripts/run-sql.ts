/**
 * Exécute un schéma (et éventuellement une requête) avec le moteur du site.
 *
 *   npx tsx scripts/run-sql.ts <schema> [--hidden] ["SELECT …"]
 *   npm run sql -- university --hidden "SELECT count(*) FROM students"
 *   echo "SELECT 1" | npm run sql -- shop -        (requête lue sur stdin)
 *
 * Sans requête : charge schema.sql + seed, puis affiche le nombre de lignes
 * de chaque table (contrôle du chargement).
 */
import { readFileSync } from 'node:fs';
import { describeSchema, listSchemas, runQuery } from '../src/engine/index.ts';
import { createNodeEngine } from '../src/engine/node.ts';
import { formatTable } from './format.ts';

const args = process.argv.slice(2);
const hidden = args.includes('--hidden') || args.includes('hidden');
const positional = args.filter((a) => a !== '--hidden' && a !== 'hidden');
const [schema, queryArg] = positional;

if (!schema || args.includes('--help') || args.includes('-h')) {
  console.log('Usage : npx tsx scripts/run-sql.ts <schema> [--hidden] ["SELECT …" | -]');
  process.exit(schema ? 0 : 1);
}

const engine = createNodeEngine();
const dataset = hidden ? 'hidden' : 'visible';
let exitCode = 0;
try {
  const schemas = await listSchemas(engine.source);
  if (!schemas.includes(schema)) {
    console.error(`Schéma inconnu : « ${schema} ». Disponibles : ${schemas.join(', ') || 'aucun'}.`);
    process.exit(1);
  }
  const started = Date.now();
  const db = await engine.database(schema, dataset);
  console.log(`Schéma ${schema} chargé (schema.sql + ${hidden ? 'seed_hidden.sql' : 'seed.sql'}) en ${Date.now() - started} ms.`);

  const query = queryArg === '-' ? readFileSync(0, 'utf8') : queryArg;
  if (!query) {
    const tables = await describeSchema(db);
    const counts = [];
    for (const t of tables) {
      const r = await runQuery(db, `SELECT count(*) FROM "${t.name}"`);
      counts.push([t.name, r.ok ? r.rows[0]?.[0] : r.error, t.columns.length]);
    }
    console.log(formatTable(['table', 'lignes', 'colonnes'], counts));
  } else {
    const r = await runQuery(db, query, { maxRows: 1000 });
    if (!r.ok) {
      console.error(`Erreur (${r.kind}) : ${r.error}${r.position !== undefined ? ` [position ${r.position}]` : ''}`);
      exitCode = 1;
    } else {
      console.log(formatTable(r.columns, r.rows));
      console.log(`(${r.rows.length} ligne${r.rows.length > 1 ? 's' : ''}${r.truncated ? ', tronqué' : ''}, ${r.durationMs} ms)`);
    }
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  exitCode = 1;
} finally {
  await engine.close();
}
process.exit(exitCode);
