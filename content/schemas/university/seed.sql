-- =====================================================================
-- university : données VISIBLES (bouton Run).
-- Cas limites : voir README.md.
-- =====================================================================

-- Le département 4 (Philosophie) n'a aucun enseignant.
-- Le département 5 (Langues) n'a aucun cours.
INSERT INTO departments (id, name, building, created_at) VALUES
    (1, 'Informatique',   'Bâtiment A', '2010-09-01 08:00:00'),
    (2, 'Mathématiques',  'Bâtiment B', '2010-09-01 08:00:00'),
    (3, 'Physique',       'Bâtiment C', '2012-09-01 08:00:00'),
    (4, 'Philosophie',    'Bâtiment D', '2018-09-01 08:00:00'),
    (5, 'Langues',        'Bâtiment E', '2020-09-01 08:00:00');

-- Hiérarchie : 1 <- 2 <- 5 (trois niveaux), 3 <- 4, 1 <- 7.
-- L'enseignant 7 (vacataire) n'a pas de département.
-- Les enseignants 7 et 8 ne sont responsables d'aucun cours.
INSERT INTO teachers (id, first_name, last_name, email, department_id, supervisor_id, hired_on, created_at) VALUES
    (1, 'Claire',  'Dubois',   'claire.dubois@univ.example',   1,    NULL, '2005-09-01', '2005-08-20 10:00:00'),
    (2, 'Marc',    'Lefèvre',  'marc.lefevre@univ.example',    1,    1,    '2012-09-01', '2012-08-25 10:00:00'),
    (3, 'Sophie',  'Bernard',  'sophie.bernard@univ.example',  2,    NULL, '2008-09-01', '2008-08-22 10:00:00'),
    (4, 'Julien',  'Moreau',   'julien.moreau@univ.example',   2,    3,    '2015-09-01', '2015-08-28 10:00:00'),
    (5, 'Nadia',   'Haddad',   'nadia.haddad@univ.example',    1,    2,    '2019-09-01', '2019-08-26 10:00:00'),
    (6, 'Paul',    'Garnier',  'paul.garnier@univ.example',    3,    NULL, '2011-09-01', '2011-08-24 10:00:00'),
    (7, 'Inès',    'Roux',     'ines.roux@univ.example',       NULL, 1,    '2023-01-15', '2023-01-10 10:00:00'),
    (8, 'Thomas',  'Martin',   'thomas.martin@univ.example',   5,    NULL, '2021-09-01', '2021-08-30 10:00:00');

-- Homonymes : deux « Léa Martin » (id 1 et 4), dans deux filières différentes.
-- advisor_id NULL pour 5, 7, 9 et 12 (piège NOT IN + NULL).
-- L'étudiant 9 n'a aucune inscription et pas de filière.
INSERT INTO students (id, first_name, last_name, email, birth_date, department_id, advisor_id, created_at) VALUES
    (1,  'Léa',     'Martin',   'lea.martin@etu.example',        '2004-03-12', 1,    2,    '2024-09-02 09:00:00'),
    (2,  'Hugo',    'Petit',    'hugo.petit@etu.example',        '2003-11-05', 1,    2,    '2024-09-02 09:05:00'),
    (3,  'Chloé',   'Durand',   'chloe.durand@etu.example',      '2002-07-21', 2,    4,    '2023-09-04 09:00:00'),
    (4,  'Léa',     'Martin',   'lea.martin2@etu.example',       '2003-01-30', 2,    3,    '2023-09-04 09:10:00'),
    (5,  'Yanis',   'Benali',   'yanis.benali@etu.example',      '2005-05-17', 1,    NULL, '2025-09-01 09:00:00'),
    (6,  'Emma',    'Leroy',    'emma.leroy@etu.example',        '2005-02-08', 3,    6,    '2025-09-01 09:20:00'),
    (7,  'Lucas',   'Girard',   'lucas.girard@etu.example',      '2002-12-01', 2,    NULL, '2023-09-04 09:30:00'),
    (8,  'Manon',   'Fontaine', 'manon.fontaine@etu.example',    '2004-08-14', 1,    5,    '2024-09-02 09:40:00'),
    (9,  'Adam',    'Rousseau', 'adam.rousseau@etu.example',     '2006-04-03', NULL, NULL, '2026-09-01 09:00:00'),
    (10, 'Jade',    'Lambert',  'jade.lambert@etu.example',      '2005-10-19', 3,    6,    '2025-09-01 09:50:00'),
    (11, 'Nathan',  'Fournier', 'nathan.fournier@etu.example',   '2006-06-25', 1,    2,    '2026-09-01 09:10:00'),
    (12, 'Sarah',   'Mercier',  'sarah.mercier@etu.example',     '2004-09-09', 4,    NULL, '2024-09-02 10:00:00');

-- Prérequis : 1 <- 2 <- 3 <- 9 (quatre niveaux), 2 <- 4, 5 <- 6 <- 10.
-- Le cours 8 n'a pas d'enseignant responsable (teacher_id NULL).
-- Le cours 9 n'a aucune inscription ; le cours 10 n'a des inscrits qu'en 2025 ;
-- le cours 5 n'a des inscrits qu'en 2024 et 2025.
INSERT INTO courses (id, code, title, credits, department_id, teacher_id, prerequisite_id, created_at) VALUES
    (1,  'INF101', 'Introduction à la programmation', 6, 1, 1,    NULL, '2015-06-01 12:00:00'),
    (2,  'INF201', 'Structures de données',           6, 1, 2,    1,    '2015-06-01 12:00:00'),
    (3,  'INF301', 'Bases de données',                6, 1, 2,    2,    '2016-06-01 12:00:00'),
    (4,  'INF302', 'Réseaux',                         4, 1, 5,    2,    '2019-06-01 12:00:00'),
    (5,  'MAT101', 'Analyse',                         6, 2, 3,    NULL, '2012-06-01 12:00:00'),
    (6,  'MAT201', 'Algèbre linéaire',                6, 2, 4,    5,    '2015-06-01 12:00:00'),
    (7,  'PHY101', 'Mécanique',                       5, 3, 6,    NULL, '2012-06-01 12:00:00'),
    (8,  'PHI101', 'Logique',                         3, 4, NULL, NULL, '2018-06-01 12:00:00'),
    (9,  'INF401', 'Intelligence artificielle',       6, 1, 1,    3,    '2026-06-01 12:00:00'),
    (10, 'MAT301', 'Probabilités',                    4, 2, 3,    6,    '2020-06-01 12:00:00');

-- Redoublements : l'étudiant 7 refait le cours 5 (2024 puis 2025),
-- l'étudiant 8 refait le cours 1 (2025 puis 2026).
-- grade NULL = note pas encore saisie.
INSERT INTO enrollments (student_id, course_id, year, semester, grade, enrolled_on) VALUES
    -- 2024
    (3,  5,  2024, 1, 15.00, '2024-09-10'),
    (4,  5,  2024, 1, 11.00, '2024-09-10'),
    (7,  5,  2024, 1,  6.50, '2024-09-11'),
    -- 2025
    (1,  1,  2025, 1, 16.00, '2025-09-08'),
    (2,  1,  2025, 1, 12.50, '2025-09-08'),
    (8,  1,  2025, 1,  8.00, '2025-09-09'),
    (3,  6,  2025, 1, 13.00, '2025-09-08'),
    (4,  6,  2025, 2, 17.50, '2026-01-19'),
    (3,  10, 2025, 2, 12.00, '2026-01-19'),
    (4,  10, 2025, 2,  9.50, '2026-01-20'),
    (7,  5,  2025, 1, 10.50, '2025-09-09'),
    -- 2026
    (1,  2,  2026, 1, 14.00, '2026-09-07'),
    (2,  2,  2026, 1, NULL,  '2026-09-07'),
    (8,  1,  2026, 1, 11.00, '2026-09-07'),
    (11, 1,  2026, 1, NULL,  '2026-09-08'),
    (5,  1,  2026, 1,  7.50, '2026-09-08'),
    (1,  3,  2026, 2, NULL,  '2026-11-16'),
    (6,  7,  2026, 1, 13.50, '2026-09-07'),
    (10, 7,  2026, 1, NULL,  '2026-09-07'),
    (12, 8,  2026, 1, 16.00, '2026-09-09'),
    (5,  4,  2026, 2, NULL,  '2026-11-16'),
    (7,  6,  2026, 1, 12.00, '2026-09-08');

-- Plusieurs examens pour certains cours (fan-out), aucun pour d'autres.
INSERT INTO exams (id, course_id, year, name, exam_date, coefficient) VALUES
    (1,  5,  2024, 'Examen final',  '2025-01-13', 1.0),
    (2,  5,  2025, 'Examen final',  '2026-01-12', 1.0),
    (3,  1,  2025, 'Partiel',       '2025-10-20', 0.4),
    (4,  1,  2025, 'Examen final',  '2026-01-14', 0.6),
    (5,  6,  2025, 'Examen final',  '2026-01-15', 1.0),
    (6,  10, 2025, 'Examen final',  '2026-06-08', 1.0),
    (7,  1,  2026, 'Partiel',       '2026-10-19', 0.4),
    (8,  1,  2026, 'Examen final',  '2027-01-13', 0.6),
    (9,  2,  2026, 'Partiel',       '2026-10-21', 0.5),
    (10, 2,  2026, 'Examen final',  '2027-01-14', 0.5),
    (11, 7,  2026, 'TP noté',       '2026-11-04', 0.3),
    (12, 7,  2026, 'Examen final',  '2027-01-15', 0.7),
    (13, 6,  2026, 'Examen final',  '2027-01-12', 1.0);

-- Barème (identique dans les données cachées : c'est une table de référence).
INSERT INTO grade_bands (letter, label, min_grade, max_grade) VALUES
    ('A', 'Très bien',  16.00, 20.00),
    ('B', 'Bien',       14.00, 15.99),
    ('C', 'Assez bien', 12.00, 13.99),
    ('D', 'Passable',   10.00, 11.99),
    ('F', 'Ajourné',     0.00,  9.99);
