# Prompt — Création des agents du projet SQLhoner

> À coller tel quel dans Claude Code, à la racine du projet `SQLhoner/`.

---

## Contexte

Je suis étudiant en L3 informatique. Je veux construire **SQLhoner**, une application web pour m'entraîner au SQL, **avec un focus principal sur les jointures**. Le site doit fonctionner comme les plateformes d'entraînement existantes : on lit un énoncé, on écrit une requête, on l'exécute, et le site dit si le résultat est correct en le comparant au résultat attendu.

Ta mission dans cette session : **créer une équipe de sous-agents** dans `.claude/agents/` (un fichier `.md` par agent, avec frontmatter `name`, `description`, `tools`), puis un fichier `CLAUDE.md` qui décrit le projet et comment les agents collaborent. Ne code pas encore l'application : prépare l'équipe qui va la construire.

## Ce qu'il faut copier des sites existants

Les agents doivent reproduire les mécaniques qui ont fait leurs preuves :

| Site | Mécanique à reprendre |
|---|---|
| **SQLBolt** | Leçon courte → exercices progressifs juste en dessous ; une notion par leçon. |
| **SQLZoo** | Exercices groupés par thème sur un même jeu de données ; correction immédiate en comparant le résultat. |
| **LeetCode (Database)** | Énoncé avec tables d'exemple + résultat attendu affiché ; bouton **Run** (données d'exemple) vs **Submit** (données cachées supplémentaires pour empêcher les réponses codées en dur) ; niveaux Easy/Medium/Hard. |
| **HackerRank SQL** | Parcours par compétence (Basic Join, Advanced Join) avec score et progression. |
| **pgexercises.com** | Un seul schéma réaliste (club, membres, réservations) réutilisé partout ; solution + explication visibles après réussite. |
| **DataLemur / StrataScratch** | Questions « style entretien » sur des données métier ; indices progressifs ; solution commentée. |
| **sql-practice.com** | Éditeur + panneau du schéma toujours visible ; exécution dans le navigateur. |
| **Select Star SQL** | Explications narratives qui montrent *pourquoi* une requête est fausse. |

Fonctionnalités de l'interface qui en découlent :
- Panneau **schéma** (tables, colonnes, types, clés étrangères) + mini diagramme relationnel.
- **Éditeur SQL** avec coloration et autocomplétion (CodeMirror 6), raccourci `Ctrl+Entrée`.
- **Tableau de résultats** + **diff** avec le résultat attendu (lignes manquantes / en trop, colonnes incorrectes).
- **Run** sur les données visibles, **Submit** sur les données visibles + un jeu de données caché.
- **Indices** débloqués un par un, puis **solution expliquée** après réussite ou abandon.
- **Progression** stockée localement (exercices réussis, tentatives, niveau).
- Pour chaque type de jointure : un **schéma visuel** (diagramme de Venn ou lignes reliées) qui montre quelles lignes sont gardées.

## Stack technique imposée

- Vite + React + TypeScript.
- **PGlite** (PostgreSQL en WebAssembly) pour exécuter le SQL dans le navigateur, sans serveur. Dialecte PostgreSQL partout.
- Exercices décrits en fichiers de données (JSON ou YAML) dans `content/`, pas codés en dur dans les composants.
- Tests avec Vitest : chaque solution officielle est exécutée et doit produire le résultat attendu.

## Programme des jointures (ordre de progression)

1. `INNER JOIN` sur clé étrangère simple
2. Jointure sur 3+ tables
3. `LEFT JOIN` / `RIGHT JOIN` — garder les lignes sans correspondance
4. **Anti-jointure** : `LEFT JOIN … WHERE x IS NULL` et `NOT EXISTS`
5. **Semi-jointure** : `EXISTS` / `IN` vs `JOIN` (doublons)
6. `FULL OUTER JOIN`
7. **Auto-jointure** (employé → manager, paires de lignes)
8. `CROSS JOIN` et produit cartésien (générer des combinaisons)
9. **Jointures non-équi** (intervalles de dates, tranches de prix)
10. Piège **condition dans `ON` vs dans `WHERE`** avec un `LEFT JOIN`
11. Piège **fan-out** : `JOIN` + `GROUP BY` qui double les sommes
12. `USING`, `NATURAL JOIN` (et pourquoi l'éviter)
13. `LATERAL` / top-N par groupe
14. Jointures combinées avec sous-requêtes, CTE et fonctions de fenêtre

Chaque notion : 3 à 6 exercices, du facile au difficile, dont au moins un exercice « piège » où la requête naïve donne un résultat faux.

## Les agents à créer

Crée ces agents (adapte les noms si besoin, mais garde les responsabilités) :

### 1. `schema-designer`
- Conçoit 2 ou 3 jeux de données réalistes (ex. université, e-commerce, cinéma) en SQL PostgreSQL : `CREATE TABLE` + `INSERT`.
- Les données doivent **exposer les cas limites des jointures** : clés étrangères `NULL`, lignes orphelines, clients sans commande, produits jamais vendus, doublons de noms, relations plusieurs-à-plusieurs, hiérarchie pour l'auto-jointure, dates pour les jointures non-équi.
- Pour chaque schéma, produit aussi une **variante cachée** (mêmes tables, autres données) pour le mode Submit.
- Outils : Read, Write, Edit, Bash.

### 2. `exercise-author`
- Écrit les exercices dans `content/` selon un format fixe : `id`, `titre`, `notion`, `difficulté`, `schéma`, `énoncé`, `solution`, `ordre_important` (bool), `indices` (liste), `explication`, `requête_piège` (la mauvaise requête typique et pourquoi elle échoue).
- Style des énoncés : comme LeetCode/DataLemur — une demande métier claire + les colonnes attendues en sortie, jamais le nom du `JOIN` à utiliser dans les exercices de niveau moyen et difficile.
- Rédige aussi la courte leçon de chaque notion (façon SQLBolt).
- Outils : Read, Write, Edit.

### 3. `exercise-verifier`
- Exécute chaque solution contre le schéma visible **et** la variante cachée avec PGlite (ou `psql` si disponible).
- Rejette un exercice si : la solution échoue, le résultat est vide sans raison, la `requête_piège` donne le même résultat que la solution (le piège ne piège rien), ou la variante cachée ne distingue pas une réponse codée en dur.
- Génère les tests Vitest correspondants.
- Outils : Read, Bash, Write.

### 4. `engine-dev`
- Code le moteur : chargement de PGlite, initialisation des schémas, exécution des requêtes avec délai maximal, lecture seule (bloquer `DROP`, `DELETE`, etc. ou réinitialiser la base après chaque exécution).
- Code la **comparaison des résultats** : comparaison en multiset (ordre ignoré sauf si `ordre_important`), noms de colonnes comparés sans tenir compte de la casse, normalisation des nombres et des `NULL`, et un diff lisible (lignes manquantes / en trop).
- Outils : Read, Write, Edit, Bash.

### 5. `frontend-dev`
- Code l'interface React : liste des notions et progression, page d'exercice (énoncé, schéma, éditeur, résultats, diff, Run/Submit, indices, solution), visualisation des jointures.
- Interface en français, responsive, thème clair/sombre.
- Outils : Read, Write, Edit, Bash.

### 6. `sql-reviewer`
- Relit les exercices comme un enseignant : énoncé ambigu ? plusieurs résultats possibles ? difficulté cohérente ? explication juste ?
- Vérifie que tout le programme des jointures ci-dessus est couvert.
- Ne modifie rien : rend une liste de problèmes à corriger, adressée à l'agent concerné.
- Outils : Read, Grep, Glob, Bash.

## Règles communes à écrire dans chaque agent

- Dialecte PostgreSQL uniquement.
- Une solution officielle n'est acceptée que si `exercise-verifier` l'a exécutée avec succès.
- Ne jamais révéler la solution dans l'énoncé ou dans les indices avant le dernier.
- Commentaires et contenu pédagogique en français ; identifiants SQL et code en anglais (`snake_case` pour les tables et colonnes).
- Chaque agent termine son travail par un court compte rendu : ce qui a été fait, ce qui reste, ce qui a échoué.

## Ordre de travail à décrire dans `CLAUDE.md`

1. `schema-designer` → schémas + variantes cachées
2. `engine-dev` → moteur PGlite + comparaison des résultats
3. `exercise-author` → leçons + exercices, notion par notion
4. `exercise-verifier` → exécution et validation (boucle avec `exercise-author` jusqu'à 0 échec)
5. `frontend-dev` → interface
6. `sql-reviewer` → relecture finale, puis corrections

## Ce que tu dois livrer maintenant

1. Les 6 fichiers dans `.claude/agents/`.
2. Un `CLAUDE.md` avec : objectif, stack, arborescence prévue, format d'un exercice (exemple complet d'un exercice `LEFT JOIN` piège), ordre de travail.
3. Un résumé de ce que tu as créé et la première commande que je devrais lancer.
