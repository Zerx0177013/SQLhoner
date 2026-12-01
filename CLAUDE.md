# SQLhoner

Application web d'entraînement au SQL, **centrée sur les jointures**. On lit un énoncé, on écrit une requête, on l'exécute dans le navigateur, et le site compare le résultat au résultat attendu. Modèles : SQLBolt (leçon + exercices), LeetCode (Run / Submit avec données cachées), pgexercises (schéma réaliste réutilisé), DataLemur (indices progressifs, solution commentée), sql-practice.com (schéma toujours visible).

## Stack

- Vite + React + TypeScript (strict)
- `@electric-sql/pglite` : PostgreSQL en WebAssembly, dans le navigateur et dans les scripts Node
- CodeMirror 6 + `@codemirror/lang-sql`
- Contenu en YAML (exercices) et Markdown (leçons), validé avec Zod
- Vitest pour les tests

Dialecte : **PostgreSQL uniquement**.

## Arborescence prévue

```
SQLhoner/
├── CLAUDE.md
├── .claude/agents/            # l'équipe d'agents (voir plus bas)
├── content/
│   ├── schemas/<schema>/      # university, shop, cinema
│   │   ├── schema.sql         # CREATE TABLE
│   │   ├── seed.sql           # données visibles (Run)
│   │   ├── seed_hidden.sql    # données cachées (Submit)
│   │   └── README.md          # tables + cas limites présents
│   ├── lessons/<notion>.md
│   └── exercises/<notion>/<id>.yaml
├── src/
│   ├── engine/                # db.ts, run.ts, compare.ts, submit.ts, content.ts
│   ├── components/
│   ├── pages/
│   └── store/progress.ts
├── scripts/
│   ├── run-sql.ts
│   └── verify-exercises.ts
└── tests/
    ├── engine/
    └── exercises.test.ts
```

## Programme des jointures (identifiants de notion)

| # | Notion (`content/exercises/<notion>/`) | Contenu |
|---|---|---|
| 1 | `01-inner-join` | INNER JOIN sur clé étrangère simple |
| 2 | `02-multi-table` | Jointure sur 3+ tables |
| 3 | `03-left-right` | LEFT / RIGHT JOIN, lignes sans correspondance |
| 4 | `04-anti-join` | `LEFT JOIN … IS NULL`, `NOT EXISTS` (et le piège `NOT IN` + NULL) |
| 5 | `05-semi-join` | `EXISTS` / `IN` vs `JOIN` (doublons) |
| 6 | `06-full-outer` | FULL OUTER JOIN |
| 7 | `07-self-join` | Auto-jointure (hiérarchie, paires) |
| 8 | `08-cross-join` | CROSS JOIN, produit cartésien |
| 9 | `09-non-equi` | Jointures sur intervalles / inégalités |
| 10 | `10-on-vs-where` | Piège : condition dans `ON` vs `WHERE` avec LEFT JOIN |
| 11 | `11-fan-out` | Piège : JOIN + GROUP BY qui double les sommes |
| 12 | `12-using-natural` | `USING`, `NATURAL JOIN` et ses dangers |
| 13 | `13-lateral` | `LATERAL`, top-N par groupe |
| 14 | `14-combined` | Jointures + sous-requêtes, CTE, fonctions de fenêtre |

Chaque notion : 3 à 6 exercices, difficulté croissante, dont au moins un exercice piège.

## Format d'un exercice

Fichier `content/exercises/10-on-vs-where/on-vs-where-01.yaml` :

```yaml
id: on-vs-where-01
titre: Inscriptions 2026 par cours
notion: 10-on-vs-where
difficulte: moyen            # facile | moyen | difficile
schema: university
enonce: |
  Le secrétariat veut, pour **chaque cours**, le nombre d'étudiants inscrits
  pour l'année 2026. Les cours sans aucun inscrit en 2026 doivent apparaître
  avec 0.

  Colonnes attendues : `course_title`, `nb_students`.
  Tri : `nb_students` décroissant, puis `course_title` croissant.
ordre_important: true
solution: |
  SELECT c.title AS course_title,
         COUNT(e.student_id) AS nb_students
  FROM courses c
  LEFT JOIN enrollments e
         ON e.course_id = c.id
        AND e.year = 2026
  GROUP BY c.id, c.title
  ORDER BY nb_students DESC, course_title ASC;
requete_piege: |
  SELECT c.title AS course_title,
         COUNT(*) AS nb_students
  FROM courses c
  LEFT JOIN enrollments e ON e.course_id = c.id
  WHERE e.year = 2026
  GROUP BY c.id, c.title
  ORDER BY nb_students DESC, course_title ASC;
indices:
  - Tous les cours doivent apparaître, même ceux qui n'ont aucun inscrit cette année.
  - Un filtre dans le WHERE s'applique après la jointure, y compris sur les lignes complétées par des NULL.
  - Déplace la condition sur l'année dans le ON, et compte une colonne de enrollments plutôt que `*`.
explication: |
  Avec un LEFT JOIN, un cours sans inscription en 2026 produit une ligne où
  toutes les colonnes de `enrollments` sont NULL. Le `WHERE e.year = 2026`
  élimine ces lignes (NULL = 2026 n'est pas vrai) : le LEFT JOIN redevient un
  INNER JOIN et les cours à 0 inscrit disparaissent. En mettant la condition
  dans le ON, elle ne sert qu'à choisir les correspondances, et le cours est
  gardé. Enfin, `COUNT(*)` compterait 1 pour la ligne NULL ; `COUNT(e.student_id)`
  ignore les NULL et donne bien 0.
```

Les clés sont en ASCII (sans accents) pour être utilisables directement en TypeScript.

## L'équipe d'agents (`.claude/agents/`)

| Agent | Rôle | Écrit dans |
|---|---|---|
| `schema-designer` | Schémas, données visibles et cachées, cas limites | `content/schemas/` |
| `engine-dev` | PGlite, exécution sécurisée, comparaison + diff, scripts | `src/engine/`, `scripts/`, `tests/engine/` |
| `exercise-author` | Leçons et exercices | `content/lessons/`, `content/exercises/` |
| `exercise-verifier` | Exécute et valide chaque exercice, tests Vitest | `tests/exercises.test.ts` |
| `frontend-dev` | Interface React | `src/components/`, `src/pages/`, `src/store/` |
| `sql-reviewer` | Relecture pédagogique, ne modifie rien | — |

## Ordre de travail

1. `schema-designer` → schémas + variantes cachées
2. `engine-dev` → initialisation du projet, moteur PGlite, comparaison, scripts
3. `exercise-author` → leçons + exercices, notion par notion ; il lance lui-même `npm run verify` jusqu'à 0 rejet et teste les erreurs les plus probables
4. `exercise-verifier` → contrôle par échantillon (`npm run answers`) ; les défauts repartent vers `exercise-author` ou `schema-designer`
5. `frontend-dev` → interface
6. `sql-reviewer` → relecture finale, puis corrections par les agents concernés

## Règles communes

- PostgreSQL uniquement.
- Une solution officielle n'est acceptée qu'après exécution réussie par `exercise-verifier`.
- La solution n'apparaît jamais dans l'énoncé ni dans les indices, sauf éventuellement le dernier.
- Contenu pédagogique et commentaires en français ; identifiants SQL et code en anglais, `snake_case` pour les tables et colonnes.
- Chaque agent termine par un compte rendu : fait / reste / échoué.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run -s verify [-- notion\|id]` | règles automatiques sur les exercices (solution, piège, colonnes, tri, fuite) |
| `npm run -s answers [-- tests/answers/x.ts]` | soumet des réponses d'étudiant (`expect: pass/fail`) comme le bouton Submit ; non-régression |
| `npm run -s sql -- <schema> [--hidden] "<requête>"` | explorer les données |
| `npx vitest run` | tous les tests (moteur + un test par exercice) |

## Économie (tokens)

- **Exécuter plutôt que calculer** : ne jamais déduire un résultat à la main, lancer `npm run sql` ou `npm run verify`.
- **Lire le minimum** : le `README.md` d'un schéma décrit les tables et les cas limites ; n'ouvrir `seed*.sql` ou `src/engine/` que pour un point précis.
- **Réutiliser les outils** : ne pas réécrire de script de vérification, compléter `tests/answers/`.
- **Comptes rendus courts** : la longueur maximale est fixée dans chaque agent ; pas de requêtes recopiées ni de tableaux redondants.
