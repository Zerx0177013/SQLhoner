# Schéma `cinema`

Un cinéma de quartier : films, genres, personnes (réalisateurs et acteurs),
génériques, salles, tranches horaires de tarif, séances, clients et billets.

- `schema.sql` : `DROP TABLE IF EXISTS` puis `CREATE TABLE` (rejouable).
- `seed.sql` : données visibles (bouton **Run**), séances du 20 au 22/11/2026.
- `seed_hidden.sql` : données cachées (bouton **Submit**), séances du 4 au
  6/12/2026. Identifiants dans d'autres plages (genres 41-49, films 101-116,
  personnes 201-215, salles 11-15, tranches 61-64, séances 501-522, clients
  301-314, billets 1001-1038), autres noms, bornes et prix, mêmes cas limites.

Charger `schema.sql` puis **un seul** des deux fichiers de données.

## Tables

| Table | Clé | Colonnes | Remarques |
|---|---|---|---|
| `genres` | `id` | `name` (unique), `created_at` | |
| `movies` | `id` | `title` (non unique), `release_year`, `duration_min`, `sequel_of` → movies (NULL possible), `created_at` | sagas = hiérarchie |
| `movie_genres` | (`movie_id`, `genre_id`) | | association plusieurs-à-plusieurs |
| `people` | `id` | `name` (non unique), `birth_year` (NULL possible), `created_at` | |
| `credits` | (`movie_id`, `person_id`, `role`) | `role` (`director`, `actor`), `character_name` (NULL pour un réalisateur) | association films ↔ personnes |
| `rooms` | `id` | `name` (unique), `capacity`, `created_at` | |
| `time_slots` | `id` | `name`, `start_time`, `end_time` (**NULL pour « Nuit »**), `base_price` | intervalle **semi-ouvert** `[start_time, end_time[` sur l'heure de début de séance |
| `screenings` | `id` | `movie_id` → movies, `room_id` → rooms, `starts_at`, `ends_at`, `created_at` | `ends_at = starts_at + duration_min` |
| `customers` | `id` | `first_name`, `last_name`, `email` (unique), `city`, `created_at` | |
| `tickets` | `id` | `screening_id` → screenings, `customer_id` → customers (**NULL = anonyme**), `seat`, `fare` (`full`, `reduced`, `child`), `price`, `sold_at` | siège unique par séance |

Volumes (ordre du tableau) : visible 7 / 12 / 17 / 12 / 24 / 4 / 4 / 14 / 10 / 26 ;
caché 9 / 16 / 23 / 15 / 33 / 5 / 4 / 22 / 14 / 38.

Invariants vérifiés (0 écart dans les deux jeux) : `ends_at` = début + durée ;
`price` = `base_price` de la tranche de `starts_at::time` (tarif `full`),
`base_price - 2.00` (`reduced`), `5.00` (`child`) ; tout billet est vendu
avant le début de sa séance ; toute séance tombe dans exactement une tranche
(avec la bonne condition semi-ouverte et le NULL géré).

## Cas limites présents

Identifiants donnés sous la forme *visible* / *caché*.

### Lignes sans correspondance (LEFT / RIGHT / FULL, anti-jointure)

| Cas | Visible | Caché |
|---|---|---|
| Film jamais programmé | 10, 11 | 112, 113, 115 |
| Film sans genre | 11 (jamais programmé) | 113 (jamais programmé), 114 (**programmé**, 2 billets) |
| Film sans générique | 11, 12 | 115, 116 |
| Genre sans film | 7 Western | 47 Western, 48 Horreur |
| Personne sans générique | 11 | 213, 215 |
| Salle sans séance | 4 | 14, 15 |
| Séance sans billet | 11 (film 12) | 516 (film 116), 519 (film 101), 521, 522 |
| Client sans billet | 7, 8, 10 | 304, 307, 311, 314 |

### NULL (et piège `NOT IN` + NULL)

| Colonne | Visible | Caché |
|---|---|---|
| `tickets.customer_id` (anonyme) | billets 3, 10, 21 | 1003, 1007, 1017, 1023, 1030, 1036 |
| `movies.sequel_of` | tous sauf 4, 5 | tous sauf 104, 105, 106 |
| `time_slots.end_time` | tranche 4 | tranche 64 |
| `people.birth_year` | 11, 12 | 214, 215 |
| `credits.character_name` | tous les `director` | idem |

Mesuré : `customers WHERE id NOT IN (SELECT customer_id FROM tickets)` → **0**
(NOT EXISTS : 3 / 4) ; `movies WHERE id NOT IN (SELECT sequel_of FROM movies)`
→ **0** (NOT EXISTS : 10 / 13).

### Plusieurs-à-plusieurs et fan-out

- `movie_genres` (films ↔ genres) et `credits` (films ↔ personnes).
- Films à 3 genres : 3 / 103 et 110 ; films à 2 réalisateurs : 9 / 110.
- Recette totale des billets : **219.00** / **332.00** ; après
  `JOIN movie_genres` (fan-out) : 408.50 / 588.00.
- `COUNT(*)` après jointure aux genres ou au générique compte plusieurs fois
  le même billet ; il faut `COUNT(DISTINCT t.id)` ou agréger avant de joindre.

### Hiérarchies et paires (auto-jointure)

- `movies.sequel_of` : 3 ← 4 ← 5 (3 niveaux) / 103 ← 104 ← 105 ← 106 (4 niveaux).
- Même personne réalisatrice et actrice : 2 (même film, 1), 1 (réalise 3-5,
  joue dans 5) / 202 (film 101), 201 (réalise 103-106, joue dans 104 et 106),
  206 (réalise 110, joue dans 108).
- Paires d'acteurs ayant tourné ensemble, saga jouée par le même acteur :
  7 / 207 (« Capitaine Vega » dans toute la saga).

### Intervalles (jointure non-équi)

- **Séances qui se chevauchent dans une salle** : 4 et 5 (salle 2) /
  504-505 et 506-507 (salle 12), plus deux cas propres au jeu caché :
  521 **entièrement contenue** dans 513 (salle 13, 82 min communes) et 512 /
  522 (salle 11) où la séance de **plus grand id commence en premier**
  (18 min). Une durée « fin de s1 − début de s2 » donne 89 et 174 : il faut
  `LEAST(fins) − GREATEST(débuts)`. **Contact sans chevauchement** (fin = début) :
  8 → 9 (salle 3) / 509 → 510 (salle 13) : `<=` au lieu de `<` les compte à tort.
- **Tranches horaires** : début pile sur une borne pour 3, 5, 7, 12 / 502,
  505, 508, 512, 513, 519. `BETWEEN start_time AND end_time` affecte deux
  tranches à 3 séances / 4 séances, et la condition sans gestion du NULL
  perd les séances de nuit : 13 (22:15) / 520 (23:00) ; la séance 7 / 508
  (début pile à l'ouverture de la Nuit) tombe alors à tort en Soirée.
  519 (09:00, caché) est sur la borne basse de la première tranche.
- Séances qui finissent le lendemain : 13 / 508, 520 (filtre par jour).
- Séances qui commencent au même instant : 512 et 513 (caché).

### Ex-æquo (top-N, `LATERAL`)

| Cas | Visible | Caché |
|---|---|---|
| Clients à même dépense totale | 1 et 2 (39.50), 6 et 9 (24.00) | 302 et 306 (26.00) |
| Films à même recette | — | 105 et 111 (46.00) ; 101 et 109 (1 billet, 6.00) |
| Films à même nombre de billets | 9, 7, 6 (3) ; 4, 2, 1 (2) | 105/106 (5) ; 111, 102, 110, 103 (4) |
| Deux billets d'un client au même `sold_at` | 2 (billets 4, 5), 6 (18, 19) | 303, 306, 310 ; **à leur date la plus récente** : 305 (1019, 1031), 309 (1025, 1035) |

### Homonymes

- Films : deux « Le Retour » (1 en 2019, 2 en 2024) / deux « Les Ombres »
  (101 en 2018, 102 en 2025). Plusieurs films de même année.
- Personnes : deux « Thomas Petit » (7, 8) / deux « Lucie Perrin » (207, 208).
- Clients : deux « Camille Durand » (1 Lyon, 3 Paris) / deux « Léo Fabre »
  (302, 309) et deux « Inès Garcia » (305, 312). Grouper par nom fusionne
  1 + 3 = 57.00, qui passe alors en tête (visible) ; 302 + 309 = 58.00 (caché).
- Genres, salles et tranches : mêmes `name` dans les deux jeux, `id` différents.

### Colonnes de même nom (danger de `NATURAL JOIN`)

- `id` : toutes les tables sauf `movie_genres` et `credits`.
- `name` : genres, people, rooms, time_slots (`movies` utilise `title`).
- `created_at` : genres, movies, people, rooms, screenings, customers.
- Résultats mesurés :
  - `tickets NATURAL JOIN screenings` → jointure sur `id` seul (sans rapport
    avec `screening_id`) : 14 lignes plausibles mais fausses / 0 ligne.
  - `movie_genres NATURAL JOIN genres` → **aucune colonne commune**, donc
    produit cartésien : 119 / 207 lignes.
  - `screenings NATURAL JOIN rooms`, `movies NATURAL JOIN genres`,
    `people NATURAL JOIN genres` → 0 ligne (`id` et `created_at` communs).
