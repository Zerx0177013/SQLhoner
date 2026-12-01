# Schéma `university`

Une université : départements, enseignants, étudiants, cours, inscriptions,
examens et barème des mentions.

- `schema.sql` : `DROP TABLE IF EXISTS` puis `CREATE TABLE` (rejouable).
- `seed.sql` : données visibles (bouton **Run**).
- `seed_hidden.sql` : données cachées (bouton **Submit**). Identifiants dans
  d'autres plages (départements 11-16, enseignants 21-31, étudiants 101-118,
  cours 41-53, examens 201-217), autres noms, plus de lignes, mêmes cas limites.

Charger `schema.sql` puis **un seul** des deux fichiers de données.
Année « courante » des données : **2026** (inscriptions 2024, 2025, 2026).

## Tables

| Table | Clé | Colonnes | Remarques |
|---|---|---|---|
| `departments` | `id` | `name`, `building`, `created_at` | |
| `teachers` | `id` | `first_name`, `last_name`, `email`, `department_id` → departments (NULL possible), `supervisor_id` → teachers (NULL possible), `hired_on`, `created_at` | hiérarchie interne |
| `students` | `id` | `first_name`, `last_name`, `email`, `birth_date`, `department_id` → departments (filière, NULL possible), `advisor_id` → teachers (référent, NULL possible), `created_at` | homonymes |
| `courses` | `id` | `code` (unique), `title`, `credits`, `department_id` → departments (NOT NULL), `teacher_id` → teachers (NULL possible), `prerequisite_id` → courses (NULL possible), `created_at` | hiérarchie interne |
| `enrollments` | (`student_id`, `course_id`, `year`) | `semester` (1 ou 2), `grade` numeric(4,2) (NULL = pas encore notée), `enrolled_on` | association plusieurs-à-plusieurs students ↔ courses ; un redoublant a plusieurs lignes pour le même cours |
| `exams` | `id` | `course_id` → courses, `year`, `name`, `exam_date`, `coefficient` | 0 à 3 examens par cours et par an : source de fan-out |
| `grade_bands` | `letter` | `label`, `min_grade`, `max_grade` | intervalles **bornes incluses**, sans trou ni chevauchement (9.99 → F, 10.00 → D) ; identique dans les deux jeux |

Volumes : visible 5 / 8 / 12 / 10 / 22 / 13 / 5 lignes ; caché 6 / 11 / 18 / 13 / 37 / 17 / 5
(dans l'ordre du tableau). `enrollments` dépasse 15 lignes car c'est la table
d'association : il en faut assez pour couvrir trois années.

## Cas limites présents

Les identifiants sont donnés sous la forme *visible* / *caché*.

### Lignes sans correspondance (LEFT / RIGHT / FULL, anti-jointure)

| Cas | Visible | Caché |
|---|---|---|
| Cours sans **aucune** inscription | 9 | 43, 51 |
| Cours avec des inscrits, mais **aucun en 2026** (exercice `on-vs-where-01`) | 5, 10 | 48, 49, 50 |
| Étudiant sans aucune inscription | 9 | 108, 116 |
| Département sans enseignant | 4 | 14, 16 |
| Département sans cours | 5 | 15, 16 |
| Enseignant responsable d'aucun cours | 7, 8 | 29, 30, 31 |
| Enseignant référent de personne | 1, 7, 8 | 21, 29, 30, 31 |
| Cours sans examen | 3, 4, 8, 9 | 42, 43, 46, 47, 51, 53 |

### Clés étrangères NULL (et piège `NOT IN` + NULL)

| Colonne | Visible | Caché |
|---|---|---|
| `teachers.department_id` (vacataire) | 7 | 29, 31 |
| `teachers.supervisor_id` (sommet de hiérarchie) | 1, 3, 6, 8 | 21, 25, 27, 30, 31 |
| `students.advisor_id` | 5, 7, 9, 12 | 104, 108, 112, 116, 117 |
| `students.department_id` | 9 | 108 |
| `courses.teacher_id` | 8 | 52, 53 |
| `courses.prerequisite_id` | 1, 5, 7, 8 | 41, 44, 49, 52, 53 |
| `enrollments.grade` (pas une FK, mais NULL) | 5 lignes | 9 lignes (dont une en 2025 : 113 au cours 42, défaillant) |

Contrôle : `SELECT count(*) FROM teachers WHERE id NOT IN (SELECT advisor_id FROM students)`
renvoie **0** dans les deux jeux, alors que la version `NOT EXISTS` renvoie 3 (visible) / 4 (caché).
Idem avec `courses.teacher_id` : 0 contre 2 / 3.

### Plusieurs-à-plusieurs et fan-out

- `enrollments` relie `students` et `courses`. Redoublements : étudiant 7 au
  cours 5 (2024, 2025), étudiant 8 au cours 1 (2025, 2026) / étudiant 103 au
  cours 44, 107 au cours 49, 111 au cours 41, 102 au cours 44 (2025, 2026),
  113 au cours 42 (2025, 2026). Un `JOIN` sans filtre sur
  l'année compte donc deux fois ces étudiants.
- `courses` ⋈ `enrollments` ⋈ `exams` (année 2026) : le cours 1 a 3 inscrits
  et 2 examens → 6 lignes ; le cours 45 (caché) a 3 inscrits et 3 examens → 9 lignes.

### Hiérarchies (auto-jointure, CTE récursive)

- `teachers.supervisor_id` : chaîne 1 ← 2 ← 5 (3 niveaux) / 21 ← 22 ← 23 ← 24 (4 niveaux).
- `courses.prerequisite_id` : chaîne 1 ← 2 ← 3 ← 9 (4 niveaux), plus 2 ← 4 et 5 ← 6 ← 10
  / 41 ← 42 ← 43, 44 ← 45 ← 46, 45 ← 47 ← 48 (4 niveaux), 49 ← 50 ← 51.
- Un enseignant peut superviser quelqu'un d'un autre département
  (7 sans département supervisé par 1 / 29 supervisé par 25).

### Intervalles (jointure non-équi)

- `grade_bands` : `e.grade BETWEEN b.min_grade AND b.max_grade`. Toutes les
  notes non NULL ont exactement une mention. Le jeu caché contient des notes
  aux bornes : 9.99, 10.00, 15.99, 14.00, 16.00.
- Dates : `teachers.hired_on`, `enrollments.enrolled_on`, `exams.exam_date`
  permettent des comparaisons de dates (ex. étudiants inscrits avant
  l'embauche d'un enseignant).

### Homonymes

- Étudiants : deux « Léa Martin » (1, 4), dans deux filières différentes /
  deux « Thomas Petit » (103, 111) et deux « Inès Garcia » (104, 109).
- Joindre sur `(first_name, last_name)` au lieu de `id` multiplie les lignes :
  `enrollments` ⋈ `students` ⋈ `students` sur le nom donne 28 lignes au lieu
  de 22 (visible), 46 au lieu de 37 (caché).

### Colonnes de même nom (danger de `NATURAL JOIN`)

- `id` : departments, teachers, students, courses, exams.
- `created_at` : departments, teachers, students, courses.
- `name` : departments, exams. `first_name` / `last_name` : teachers, students.
- `department_id` : teachers, students, courses. `year` / `course_id` : enrollments, exams.
- Résultats mesurés :
  - `courses NATURAL JOIN departments` → 0 ligne (jointure sur `id` **et** `created_at`).
  - `students NATURAL JOIN teachers` → 0 ligne (id, noms, email, département, created_at).
  - `students NATURAL JOIN enrollments` → **aucune colonne commune** : produit
    cartésien, 264 lignes (12 × 22) / 666 lignes (18 × 37).

## Cas limites ajoutés au jeu caché pour le lot 3

Uniquement dans `seed_hidden.sql` (le jeu visible n'a pas ces cas) ; réponses
fautives correspondantes dans `tests/answers/lot3-cas-limites.ts`.

| Cas | Données cachées | Erreur détectée |
|---|---|---|
| Même cours **validé deux fois** (note ≥ 10 deux années) | 102 au cours 44 : 15.99 (2025) puis 16.50 (2026) | oublier `DISTINCT` compte deux fois les crédits (`combined-02`) |
| Redoublant dont la **note précédente est NULL** | 113 au cours 42 : NULL (2025) puis 12.75 (2026) | filtrer `previous_grade IS NOT NULL` au lieu de l'année précédente (`combined-05`) |
| **Examen sans aucun inscrit** la même année | examen 217, rattrapage 2025 du cours 50 (inscrits seulement en 2024) | `JOIN` / `NATURAL JOIN` interne au lieu de `LEFT JOIN` (`using-natural-02`) |

## Résultats de référence de `on-vs-where-01`

| | Visible | Caché |
|---|---|---|
| Solution (condition dans `ON`) | 10 lignes, dont 3 à 0 (Analyse, Intelligence artificielle, Probabilités) | 13 lignes, dont 5 à 0 |
| Requête piège (condition dans `WHERE`) | 7 lignes | 8 lignes |
