-- =====================================================================
-- Données VISIBLES du schéma « cinema » (bouton Run).
-- Cas limites : voir README.md.
-- =====================================================================

-- Genres : 7 « Western » n'a aucun film.
INSERT INTO genres (id, name, created_at) VALUES
    (1, 'Drame',           '2025-01-10 09:00'),
    (2, 'Comédie',         '2025-01-10 09:00'),
    (3, 'Science-fiction', '2025-01-10 09:00'),
    (4, 'Animation',       '2025-01-10 09:00'),
    (5, 'Documentaire',    '2025-01-10 09:00'),
    (6, 'Thriller',        '2025-01-10 09:00'),
    (7, 'Western',         '2025-03-02 14:30');

-- Films : deux « Le Retour » (1 et 2), saga 3 <- 4 <- 5 ;
-- 10 et 11 jamais programmés ; 11 sans genre ; 11 et 12 sans générique.
INSERT INTO movies (id, title, release_year, duration_min, sequel_of, created_at) VALUES
    (1,  'Le Retour',          2019, 105, NULL, '2025-01-12 10:00'),
    (2,  'Le Retour',          2024,  98, NULL, '2025-01-12 10:05'),
    (3,  'Orbite basse',       2021, 128, NULL, '2025-01-12 10:10'),
    (4,  'Orbite basse 2',     2023, 131, 3,    '2025-01-12 10:15'),
    (5,  'Orbite basse 3',     2026, 140, 4,    '2026-02-01 08:00'),
    (6,  'Les Petits Pas',     2022,  85, NULL, '2025-01-12 10:20'),
    (7,  'Midi à Marseille',   2024, 102, NULL, '2025-01-12 10:25'),
    (8,  'Sous la glace',      2025,  95, NULL, '2025-06-03 11:00'),
    (9,  'Nuit blanche',       2025, 112, NULL, '2025-09-15 16:00'),
    (10, 'La Dernière Séance', 2026, 118, NULL, '2026-05-20 09:30'),
    (11, 'Rivages',            2025,  90, NULL, '2026-06-01 12:00'),
    (12, 'Brouillard',         2026, 101, NULL, '2026-10-01 10:00');

-- Film <-> genre : le film 3 a 3 genres (fan-out).
INSERT INTO movie_genres (movie_id, genre_id) VALUES
    (1, 1),
    (2, 1), (2, 6),
    (3, 3), (3, 6), (3, 1),
    (4, 3), (4, 6),
    (5, 3),
    (6, 4), (6, 2),
    (7, 2),
    (8, 5),
    (9, 6), (9, 1),
    (10, 1),
    (12, 6);

-- Personnes : deux « Thomas Petit » (7 et 8) ; 11 sans aucun générique ;
-- naissance inconnue pour 11 et 12.
INSERT INTO people (id, name, birth_year, created_at) VALUES
    (1,  'Claire Moreau',  1975, '2025-01-12 11:00'),
    (2,  'Hugo Lefèvre',   1968, '2025-01-12 11:00'),
    (3,  'Inès Dubois',    1982, '2025-01-12 11:00'),
    (4,  'Malik Benali',   1979, '2025-01-12 11:00'),
    (5,  'Sophie Garnier', 1971, '2025-01-12 11:00'),
    (6,  'Léa Marchand',   1990, '2025-01-12 11:00'),
    (7,  'Thomas Petit',   1985, '2025-01-12 11:00'),
    (8,  'Thomas Petit',   1998, '2025-09-15 16:10'),
    (9,  'Nora Haddad',    1993, '2025-01-12 11:00'),
    (10, 'Jules Roche',    1987, '2025-01-12 11:00'),
    (11, 'Emma Fontaine',  NULL, '2026-03-08 15:00'),
    (12, 'Paul Girard',    NULL, '2026-05-20 09:35');

-- Génériques. 2 réalise ET joue dans le film 1 ; 1 réalise 3, 4, 5 et joue
-- dans 5 ; le film 9 a deux réalisatrices (5 et 6).
INSERT INTO credits (movie_id, person_id, role, character_name) VALUES
    (1,  2,  'director', NULL),
    (1,  2,  'actor',    'Antoine'),
    (1,  7,  'actor',    'Marc'),
    (2,  3,  'director', NULL),
    (2,  9,  'actor',    'Sarah'),
    (2,  10, 'actor',    'Victor'),
    (3,  1,  'director', NULL),
    (3,  7,  'actor',    'Commandant Roy'),
    (3,  9,  'actor',    'Docteure Lin'),
    (4,  1,  'director', NULL),
    (4,  7,  'actor',    'Commandant Roy'),
    (5,  1,  'director', NULL),
    (5,  1,  'actor',    'La contrôleuse'),
    (5,  7,  'actor',    'Commandant Roy'),
    (6,  4,  'director', NULL),
    (7,  4,  'director', NULL),
    (7,  6,  'actor',    'Fanny'),
    (7,  10, 'actor',    'Marius'),
    (8,  5,  'director', NULL),
    (9,  5,  'director', NULL),
    (9,  6,  'director', NULL),
    (9,  8,  'actor',    'Le veilleur'),
    (9,  9,  'actor',    'Inspectrice Kader'),
    (10, 12, 'director', NULL);

-- Salles : 4 « Salle Truffaut » n'a aucune séance (en travaux).
INSERT INTO rooms (id, name, capacity, created_at) VALUES
    (1, 'Salle Lumière', 180, '2024-09-01 08:00'),
    (2, 'Salle Méliès',  120, '2024-09-01 08:00'),
    (3, 'Salle Varda',    60, '2024-09-01 08:00'),
    (4, 'Salle Truffaut', 40, '2026-10-15 08:00');

-- Tranches horaires : [start_time, end_time[ ; la Nuit n'a pas de fin.
INSERT INTO time_slots (id, name, start_time, end_time, base_price) VALUES
    (1, 'Matinée',    '09:00', '12:00',  6.50),
    (2, 'Après-midi', '12:00', '18:00',  8.50),
    (3, 'Soirée',     '18:00', '22:00', 11.00),
    (4, 'Nuit',       '22:00', NULL,     9.00);

-- Séances du 20 au 22 novembre 2026. Salle 2 : 4 et 5 se chevauchent.
-- Salle 3 : 9 commence à l'instant exact où 8 finit (contact, pas
-- chevauchement). Débuts pile sur une borne de tranche : 3, 5, 7, 12.
-- La séance 11 n'a vendu aucun billet.
INSERT INTO screenings (id, movie_id, room_id, starts_at, ends_at, created_at) VALUES
    (1,  3,  1, '2026-11-20 14:00', '2026-11-20 16:08', '2026-11-01 09:00'),
    (2,  3,  1, '2026-11-20 20:30', '2026-11-20 22:38', '2026-11-01 09:00'),
    (3,  5,  1, '2026-11-21 18:00', '2026-11-21 20:20', '2026-11-01 09:00'),
    (4,  1,  2, '2026-11-20 10:30', '2026-11-20 12:15', '2026-11-01 09:00'),
    (5,  2,  2, '2026-11-20 12:00', '2026-11-20 13:38', '2026-11-02 17:45'),
    (6,  7,  2, '2026-11-21 16:00', '2026-11-21 17:42', '2026-11-01 09:00'),
    (7,  9,  2, '2026-11-21 22:00', '2026-11-21 23:52', '2026-11-01 09:00'),
    (8,  6,  3, '2026-11-21 10:00', '2026-11-21 11:25', '2026-11-01 09:00'),
    (9,  8,  3, '2026-11-21 11:25', '2026-11-21 13:00', '2026-11-01 09:00'),
    (10, 4,  3, '2026-11-21 20:00', '2026-11-21 22:11', '2026-11-01 09:00'),
    (11, 12, 3, '2026-11-22 16:00', '2026-11-22 17:41', '2026-11-05 10:00'),
    (12, 7,  1, '2026-11-22 18:00', '2026-11-22 19:42', '2026-11-01 09:00'),
    (13, 9,  3, '2026-11-22 22:15', '2026-11-23 00:07', '2026-11-01 09:00'),
    (14, 1,  2, '2026-11-22 15:00', '2026-11-22 16:45', '2026-11-01 09:00');

-- Clients : deux « Camille Durand » (1 Lyon, 3 Paris) ; 7, 8, 10 sans billet.
INSERT INTO customers (id, first_name, last_name, email, city, created_at) VALUES
    (1,  'Camille', 'Durand',  'camille.durand@example.fr',  'Lyon',  '2025-02-03 18:20'),
    (2,  'Yanis',   'Martin',  'yanis.martin@example.fr',    'Paris', '2025-04-11 12:00'),
    (3,  'Camille', 'Durand',  'c.durand75@example.fr',      'Paris', '2025-07-22 20:15'),
    (4,  'Chloé',   'Bernard', 'chloe.bernard@example.fr',   'Lyon',  '2025-08-30 10:40'),
    (5,  'Lucas',   'Petit',   'lucas.petit@example.fr',     'Lille', '2025-10-05 09:10'),
    (6,  'Manon',   'Roux',    'manon.roux@example.fr',      'Lyon',  '2026-01-14 14:00'),
    (7,  'Hugo',    'Lambert', 'hugo.lambert@example.fr',    'Paris', '2026-03-19 19:30'),
    (8,  'Sarah',   'Mercier', 'sarah.mercier@example.fr',   'Lille', '2026-06-02 11:45'),
    (9,  'Adam',    'Faure',   'adam.faure@example.fr',      'Lyon',  '2026-09-09 16:05'),
    (10, 'Zoé',     'Blanc',   'zoe.blanc@example.fr',       'Paris', '2026-11-18 08:00');

-- Billets : customer_id NULL = achat anonyme au guichet (3, 10, 21).
INSERT INTO tickets (id, screening_id, customer_id, seat, fare, price, sold_at) VALUES
    (1,  1,  1,    'A1', 'full',     8.50, '2026-11-18 10:00'),
    (2,  1,  3,    'A2', 'reduced',  6.50, '2026-11-18 11:30'),
    (3,  1,  NULL, 'A3', 'full',     8.50, '2026-11-20 13:45'),
    (4,  2,  2,    'B4', 'full',    11.00, '2026-11-19 09:00'),
    (5,  2,  2,    'B5', 'full',    11.00, '2026-11-19 09:00'),
    (6,  2,  4,    'B6', 'reduced',  9.00, '2026-11-20 19:10'),
    (7,  3,  1,    'C1', 'full',    11.00, '2026-11-19 21:00'),
    (8,  3,  5,    'C2', 'full',    11.00, '2026-11-20 08:30'),
    (9,  3,  6,    'C3', 'reduced',  9.00, '2026-11-21 12:00'),
    (10, 3,  NULL, 'C4', 'full',    11.00, '2026-11-21 17:50'),
    (11, 4,  9,    'D1', 'reduced',  4.50, '2026-11-19 15:00'),
    (12, 5,  2,    'D2', 'full',     8.50, '2026-11-19 09:05'),
    (13, 5,  9,    'D3', 'full',     8.50, '2026-11-19 15:02'),
    (14, 6,  4,    'E1', 'full',     8.50, '2026-11-20 19:15'),
    (15, 6,  6,    'E2', 'child',    5.00, '2026-11-21 12:05'),
    (16, 7,  5,    'F1', 'full',     9.00, '2026-11-20 08:35'),
    (17, 7,  1,    'F2', 'full',     9.00, '2026-11-21 20:40'),
    (18, 8,  6,    'G1', 'child',    5.00, '2026-11-20 18:00'),
    (19, 8,  6,    'G2', 'child',    5.00, '2026-11-20 18:00'),
    (20, 8,  4,    'G3', 'reduced',  4.50, '2026-11-20 19:20'),
    (21, 9,  NULL, 'H1', 'full',     6.50, '2026-11-21 11:00'),
    (22, 10, 3,    'J1', 'full',    11.00, '2026-11-21 10:00'),
    (23, 10, 1,    'J2', 'full',    11.00, '2026-11-21 19:40'),
    (24, 12, 9,    'K1', 'full',    11.00, '2026-11-21 16:30'),
    (25, 13, 2,    'L1', 'full',     9.00, '2026-11-22 10:00'),
    (26, 14, 5,    'M1', 'reduced',  6.50, '2026-11-22 09:45');
