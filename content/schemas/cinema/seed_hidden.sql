-- =====================================================================
-- Données CACHÉES du schéma « cinema » (bouton Submit).
-- Mêmes cas limites que seed.sql, autres identifiants et valeurs,
-- plus de lignes. Voir README.md.
-- =====================================================================

-- Genres : 47 « Western » et 48 « Horreur » n'ont aucun film.
INSERT INTO genres (id, name, created_at) VALUES
    (41, 'Drame',           '2024-11-04 09:00'),
    (42, 'Comédie',         '2024-11-04 09:00'),
    (43, 'Science-fiction', '2024-11-04 09:00'),
    (44, 'Animation',       '2024-11-04 09:00'),
    (45, 'Documentaire',    '2024-11-04 09:00'),
    (46, 'Thriller',        '2024-11-04 09:00'),
    (47, 'Western',         '2025-02-17 10:00'),
    (48, 'Horreur',         '2025-10-31 18:00'),
    (49, 'Romance',         '2025-02-14 12:00');

-- Films : deux « Les Ombres » (101, 102) ; saga 103 <- 104 <- 105 <- 106
-- (4 niveaux) ; 112, 113, 115 jamais programmés ; 113 et 114 sans genre ;
-- 115 et 116 sans générique.
INSERT INTO movies (id, title, release_year, duration_min, sequel_of, created_at) VALUES
    (101, 'Les Ombres',        2018, 110, NULL, '2024-11-05 10:00'),
    (102, 'Les Ombres',        2025,  96, NULL, '2025-04-02 10:00'),
    (103, 'Galaxie Nord',      2020, 125, NULL, '2024-11-05 10:05'),
    (104, 'Galaxie Nord II',   2022, 130, 103,  '2024-11-05 10:10'),
    (105, 'Galaxie Nord III',  2024, 135, 104,  '2024-11-05 10:15'),
    (106, 'Galaxie Nord IV',   2026, 138, 105,  '2026-03-01 09:00'),
    (107, 'Le Petit Phare',    2023,  82, NULL, '2024-11-05 10:20'),
    (108, 'Bonjour Lille',     2025,  99, NULL, '2025-05-12 14:00'),
    (109, 'Les Glaciers',      2024,  88, NULL, '2024-11-05 10:25'),
    (110, 'Code rouge',        2026, 115, NULL, '2026-01-20 11:00'),
    (111, 'Après la pluie',    2026, 104, NULL, '2026-02-10 11:00'),
    (112, 'Minuit pile',       2025, 108, NULL, '2025-08-08 08:00'),
    (113, 'Le Grand Large',    2026, 120, NULL, '2026-06-15 09:00'),
    (114, 'Terre brûlée',      2026,  97, NULL, '2026-07-01 09:00'),
    (115, 'Silence',           2025,  93, NULL, '2025-12-01 09:00'),
    (116, 'Écho',              2026, 100, NULL, '2026-11-02 09:00');

-- Film <-> genre : 103 et 110 ont 3 genres (fan-out).
INSERT INTO movie_genres (movie_id, genre_id) VALUES
    (101, 41),
    (102, 41), (102, 46),
    (103, 43), (103, 46), (103, 41),
    (104, 43),
    (105, 43), (105, 46),
    (106, 43),
    (107, 44), (107, 42),
    (108, 42),
    (109, 45),
    (110, 46), (110, 41), (110, 43),
    (111, 41), (111, 49),
    (112, 46),
    (115, 41),
    (116, 46), (116, 49);

-- Personnes : deux « Lucie Perrin » (207, 208) ; 213 et 215 sans
-- générique ; naissance inconnue pour 214 et 215.
INSERT INTO people (id, name, birth_year, created_at) VALUES
    (201, 'Hélène Vasseur',   1970, '2024-11-05 11:00'),
    (202, 'Bastien Royer',    1965, '2024-11-05 11:00'),
    (203, 'Amina Diallo',     1988, '2025-04-02 10:10'),
    (204, 'Olivier Brun',     1977, '2024-11-05 11:00'),
    (205, 'Julie Carpentier', 1974, '2024-11-05 11:00'),
    (206, 'Romain Gauthier',  1983, '2024-11-05 11:00'),
    (207, 'Lucie Perrin',     1980, '2024-11-05 11:00'),
    (208, 'Lucie Perrin',     2001, '2026-01-20 11:05'),
    (209, 'Karim Saidi',      1991, '2024-11-05 11:00'),
    (210, 'Anaïs Leroy',      1995, '2025-04-02 10:15'),
    (211, 'Maxime Colin',     1986, '2026-02-10 11:05'),
    (212, 'Elsa Noël',        1999, '2026-02-10 11:05'),
    (213, 'Théo Masson',      1992, '2025-09-01 09:00'),
    (214, 'Nadia Cherif',     NULL, '2025-08-08 08:05'),
    (215, 'Bruno Vidal',      NULL, '2026-10-10 10:00');

-- Génériques. 202 réalise ET joue dans 101 ; 201 réalise 103 à 106 et joue
-- dans 104 et 106 ; le film 110 a deux réalisateurs (205 et 206) ; 206
-- est aussi acteur (film 108).
INSERT INTO credits (movie_id, person_id, role, character_name) VALUES
    (101, 202, 'director', NULL),
    (101, 202, 'actor',    'Paul'),
    (101, 207, 'actor',    'Irène'),
    (102, 203, 'director', NULL),
    (102, 209, 'actor',    'Samir'),
    (102, 210, 'actor',    'Jeanne'),
    (103, 201, 'director', NULL),
    (103, 207, 'actor',    'Capitaine Vega'),
    (103, 209, 'actor',    'Ingénieur Malo'),
    (104, 201, 'director', NULL),
    (104, 201, 'actor',    'La pilote'),
    (104, 207, 'actor',    'Capitaine Vega'),
    (105, 201, 'director', NULL),
    (105, 207, 'actor',    'Capitaine Vega'),
    (106, 201, 'director', NULL),
    (106, 201, 'actor',    'La pilote'),
    (106, 207, 'actor',    'Capitaine Vega'),
    (107, 204, 'director', NULL),
    (108, 204, 'director', NULL),
    (108, 206, 'actor',    'Gaspard'),
    (108, 210, 'actor',    'Louise'),
    (109, 205, 'director', NULL),
    (110, 205, 'director', NULL),
    (110, 206, 'director', NULL),
    (110, 208, 'actor',    'Agent Roussel'),
    (110, 209, 'actor',    'Commissaire Ba'),
    (111, 211, 'director', NULL),
    (111, 208, 'actor',    'Marthe'),
    (111, 212, 'actor',    'Rose'),
    (112, 214, 'director', NULL),
    (113, 214, 'director', NULL),
    (114, 214, 'director', NULL),
    (114, 212, 'actor',    'Alice');

-- Salles : 14 et 15 n'ont aucune séance.
INSERT INTO rooms (id, name, capacity, created_at) VALUES
    (11, 'Salle Lumière',  200, '2023-09-01 08:00'),
    (12, 'Salle Méliès',   110, '2023-09-01 08:00'),
    (13, 'Salle Varda',     70, '2023-09-01 08:00'),
    (14, 'Salle Truffaut',  45, '2026-09-01 08:00'),
    (15, 'Salle Chaplin',   30, '2026-11-20 08:00');

-- Tranches horaires : [start_time, end_time[ ; la Nuit n'a pas de fin.
-- Bornes et prix différents du jeu visible.
INSERT INTO time_slots (id, name, start_time, end_time, base_price) VALUES
    (61, 'Matinée',    '09:00', '12:30',  6.00),
    (62, 'Après-midi', '12:30', '18:00',  8.00),
    (63, 'Soirée',     '18:00', '22:30', 12.00),
    (64, 'Nuit',       '22:30', NULL,     9.50);

-- Séances du 4 au 6 décembre 2026. Salle 12 : 504/505 et 506/507 se
-- chevauchent. Salle 13 : 510 commence à l'instant exact où 509 finit.
-- 508 et 520 se terminent le lendemain. 512 et 513 commencent au même
-- instant. Débuts pile sur une borne : 502, 505, 508, 512, 513, 519.
-- 516, 519, 521 et 522 n'ont vendu aucun billet.
INSERT INTO screenings (id, movie_id, room_id, starts_at, ends_at, created_at) VALUES
    (501, 103, 11, '2026-12-04 14:00', '2026-12-04 16:05', '2026-11-15 09:00'),
    (502, 105, 11, '2026-12-04 18:00', '2026-12-04 20:15', '2026-11-15 09:00'),
    (503, 106, 11, '2026-12-04 20:30', '2026-12-04 22:48', '2026-11-15 09:00'),
    (504, 101, 12, '2026-12-04 10:45', '2026-12-04 12:35', '2026-11-15 09:00'),
    (505, 102, 12, '2026-12-04 12:30', '2026-12-04 14:06', '2026-11-16 18:30'),
    (506, 108, 12, '2026-12-04 16:00', '2026-12-04 17:39', '2026-11-15 09:00'),
    (507, 110, 12, '2026-12-04 17:30', '2026-12-04 19:25', '2026-11-16 18:35'),
    (508, 110, 12, '2026-12-05 22:30', '2026-12-06 00:25', '2026-11-15 09:00'),
    (509, 107, 13, '2026-12-05 10:00', '2026-12-05 11:22', '2026-11-15 09:00'),
    (510, 109, 13, '2026-12-05 11:22', '2026-12-05 12:50', '2026-11-15 09:00'),
    (511, 104, 13, '2026-12-05 20:00', '2026-12-05 22:10', '2026-11-15 09:00'),
    (512, 111, 11, '2026-12-05 18:00', '2026-12-05 19:44', '2026-11-15 09:00'),
    (513, 108, 13, '2026-12-05 18:00', '2026-12-05 19:39', '2026-11-15 09:00'),
    (514, 114, 12, '2026-12-05 15:00', '2026-12-05 16:37', '2026-11-15 09:00'),
    (515, 106, 11, '2026-12-06 14:00', '2026-12-06 16:18', '2026-11-15 09:00'),
    (516, 116, 13, '2026-12-06 16:00', '2026-12-06 17:40', '2026-11-20 10:00'),
    (517, 102, 12, '2026-12-06 21:00', '2026-12-06 22:36', '2026-11-15 09:00'),
    (518, 111, 11, '2026-12-06 20:30', '2026-12-06 22:14', '2026-11-15 09:00'),
    (519, 101, 13, '2026-12-06 09:00', '2026-12-06 10:50', '2026-11-15 09:00'),
    (520, 105, 12, '2026-12-06 23:00', '2026-12-07 01:15', '2026-11-15 09:00'),
    -- Ajouts pour les chevauchements : 521 est ENTIÈREMENT CONTENUE dans 513
    -- (salle 13) ; 522 commence AVANT 512 (salle 11) alors que son id est plus
    -- grand. Aucune des deux n'a vendu de billet.
    (521, 107, 13, '2026-12-05 18:10', '2026-12-05 19:32', '2026-11-25 10:00'),
    (522, 109, 11, '2026-12-05 16:50', '2026-12-05 18:18', '2026-11-25 10:05');

-- Clients : deux « Léo Fabre » (302 Nantes, 309 Lyon), deux « Inès Garcia »
-- (305 Lyon, 312 Paris) ; 304, 307, 311, 314 sans billet.
INSERT INTO customers (id, first_name, last_name, email, city, created_at) VALUES
    (301, 'Mathis',  'Rey',      'mathis.rey@example.fr',      'Lyon',     '2024-12-01 10:00'),
    (302, 'Léo',     'Fabre',    'leo.fabre@example.fr',       'Nantes',   '2025-01-15 19:00'),
    (303, 'Clara',   'Morel',    'clara.morel@example.fr',     'Paris',    '2025-03-03 08:30'),
    (304, 'Nathan',  'Guérin',   'nathan.guerin@example.fr',   'Lyon',     '2025-04-20 13:15'),
    (305, 'Inès',    'Garcia',   'ines.garcia@example.fr',     'Lyon',     '2025-05-05 17:45'),
    (306, 'Rose',    'Lemaire',  'rose.lemaire@example.fr',    'Nantes',   '2025-06-18 11:00'),
    (307, 'Ethan',   'Picard',   'ethan.picard@example.fr',    'Paris',    '2025-08-01 09:00'),
    (308, 'Lina',    'Aubert',   'lina.aubert@example.fr',     'Lyon',     '2025-09-12 20:10'),
    (309, 'Léo',     'Fabre',    'leo.fabre69@example.fr',     'Lyon',     '2025-10-30 14:25'),
    (310, 'Jade',    'Renaud',   'jade.renaud@example.fr',     'Nantes',   '2026-01-07 10:50'),
    (311, 'Noah',    'Schmitt',  'noah.schmitt@example.fr',    'Paris',    '2026-02-22 16:40'),
    (312, 'Inès',    'Garcia',   'ines.garcia75@example.fr',   'Paris',    '2026-04-09 12:00'),
    (313, 'Louis',   'Barbier',  'louis.barbier@example.fr',   'Lyon',     '2026-07-14 21:00'),
    (314, 'Alice',   'Lucas',    'alice.lucas@example.fr',     'Nantes',   '2026-12-01 07:30');

-- Billets : customer_id NULL = achat anonyme (1003, 1007, 1017, 1023,
-- 1030, 1036).
INSERT INTO tickets (id, screening_id, customer_id, seat, fare, price, sold_at) VALUES
    (1001, 501, 301,  'A1', 'full',     8.00, '2026-12-01 10:00'),
    (1002, 501, 302,  'A2', 'reduced',  6.00, '2026-12-01 18:20'),
    (1003, 501, NULL, 'A3', 'full',     8.00, '2026-12-04 13:40'),
    (1004, 501, 309,  'A4', 'full',     8.00, '2026-12-02 09:15'),
    (1005, 502, 303,  'B1', 'full',    12.00, '2026-12-02 20:00'),
    (1006, 502, 303,  'B2', 'child',    5.00, '2026-12-02 20:00'),
    (1007, 502, NULL, 'B3', 'reduced', 10.00, '2026-12-04 17:30'),
    (1008, 503, 305,  'C1', 'full',    12.00, '2026-12-03 08:00'),
    (1009, 503, 312,  'C2', 'full',    12.00, '2026-12-03 08:05'),
    (1010, 503, 301,  'C3', 'reduced', 10.00, '2026-12-03 12:00'),
    (1011, 504, 306,  'D1', 'full',     6.00, '2026-12-03 19:00'),
    (1012, 505, 308,  'E1', 'full',     8.00, '2026-12-03 21:30'),
    (1013, 505, 302,  'E2', 'full',     8.00, '2026-12-04 07:45'),
    (1014, 506, 310,  'F1', 'child',    5.00, '2026-12-02 17:00'),
    (1015, 506, 310,  'F2', 'full',     8.00, '2026-12-02 17:00'),
    (1016, 507, 313,  'G1', 'full',     8.00, '2026-12-04 11:10'),
    (1017, 507, NULL, 'G2', 'full',     8.00, '2026-12-04 17:20'),
    (1018, 508, 303,  'H1', 'full',     9.50, '2026-12-05 12:00'),
    (1019, 508, 305,  'H2', 'reduced',  7.50, '2026-12-05 21:00'),
    (1020, 509, 306,  'J1', 'child',    5.00, '2026-12-04 18:30'),
    (1021, 509, 306,  'J2', 'child',    5.00, '2026-12-04 18:30'),
    (1022, 509, 310,  'J3', 'reduced',  4.00, '2026-12-04 19:00'),
    (1023, 510, NULL, 'K1', 'full',     6.00, '2026-12-05 11:00'),
    (1024, 511, 301,  'L1', 'full',    12.00, '2026-12-04 22:00'),
    (1025, 511, 309,  'L2', 'full',    12.00, '2026-12-05 10:30'),
    (1026, 512, 302,  'M1', 'full',    12.00, '2026-12-05 09:00'),
    (1027, 512, 312,  'M2', 'reduced', 10.00, '2026-12-05 09:20'),
    (1028, 513, 308,  'N1', 'full',    12.00, '2026-12-05 16:45'),
    (1029, 514, 313,  'P1', 'full',     8.00, '2026-12-05 08:15'),
    (1030, 514, NULL, 'P2', 'reduced',  6.00, '2026-12-05 14:50'),
    (1031, 515, 305,  'Q1', 'full',     8.00, '2026-12-05 21:00'),
    (1032, 515, 301,  'Q2', 'full',     8.00, '2026-12-06 09:00'),
    (1033, 517, 303,  'R1', 'full',    12.00, '2026-12-06 10:00'),
    (1034, 517, 306,  'R2', 'reduced', 10.00, '2026-12-06 10:05'),
    (1035, 518, 309,  'S1', 'full',    12.00, '2026-12-05 10:30'),
    (1036, 518, NULL, 'S2', 'full',    12.00, '2026-12-06 20:00'),
    (1037, 520, 313,  'T1', 'full',     9.50, '2026-12-06 15:00'),
    (1038, 520, 308,  'T2', 'full',     9.50, '2026-12-06 18:40');
