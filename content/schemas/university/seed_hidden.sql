-- =====================================================================
-- university : données CACHÉES (bouton Submit).
-- Mêmes tables et mêmes cas limites que seed.sql, mais avec d'autres
-- identifiants, d'autres valeurs et un peu plus de lignes, pour qu'une
-- requête codée en dur sur les données visibles échoue.
-- =====================================================================

-- Le département 14 (Histoire) et le 16 (Musicologie) n'ont aucun enseignant.
-- Les départements 15 (Chimie) et 16 (Musicologie) n'ont aucun cours.
INSERT INTO departments (id, name, building, created_at) VALUES
    (11, 'Biologie',     'Pavillon Nord',  '2009-09-01 08:00:00'),
    (12, 'Informatique', 'Pavillon Ouest', '2011-09-01 08:00:00'),
    (13, 'Économie',     'Pavillon Sud',   '2013-09-01 08:00:00'),
    (14, 'Histoire',     'Pavillon Est',   '2016-09-01 08:00:00'),
    (15, 'Chimie',       'Pavillon Nord',  '2019-09-01 08:00:00'),
    (16, 'Musicologie',  'Annexe',         '2024-09-01 08:00:00');

-- Hiérarchie : 21 <- 22 <- 23 <- 24 (quatre niveaux), 25 <- 26, 25 <- 29, 27 <- 28.
-- Les enseignants 29 et 31 n'ont pas de département.
-- Les enseignants 29, 30 et 31 ne sont responsables d'aucun cours.
INSERT INTO teachers (id, first_name, last_name, email, department_id, supervisor_id, hired_on, created_at) VALUES
    (21, 'Hélène',    'Fabre',    'helene.fabre@univ.example',      12,   NULL, '2004-09-01', '2004-08-18 10:00:00'),
    (22, 'Olivier',   'Caron',    'olivier.caron@univ.example',     12,   21,   '2010-09-01', '2010-08-23 10:00:00'),
    (23, 'Rachid',    'Amrani',   'rachid.amrani@univ.example',     12,   22,   '2016-09-01', '2016-08-29 10:00:00'),
    (24, 'Lucie',     'Perrot',   'lucie.perrot@univ.example',      12,   23,   '2022-09-01', '2022-08-29 10:00:00'),
    (25, 'François',  'Marchand', 'francois.marchand@univ.example', 11,   NULL, '2007-09-01', '2007-08-27 10:00:00'),
    (26, 'Aïcha',     'Diallo',   'aicha.diallo@univ.example',      11,   25,   '2017-09-01', '2017-08-28 10:00:00'),
    (27, 'Bernard',   'Colin',    'bernard.colin@univ.example',     13,   NULL, '2009-09-01', '2009-08-24 10:00:00'),
    (28, 'Céline',    'Vidal',    'celine.vidal@univ.example',      13,   27,   '2018-09-01', '2018-08-27 10:00:00'),
    (29, 'Pierre',    'Noël',     'pierre.noel@univ.example',       NULL, 25,   '2025-02-01', '2025-01-27 10:00:00'),
    (30, 'Mathilde',  'Brun',     'mathilde.brun@univ.example',     15,   NULL, '2020-09-01', '2020-08-31 10:00:00'),
    (31, 'Kevin',     'Morel',    'kevin.morel@univ.example',       NULL, NULL, '2026-02-01', '2026-01-26 10:00:00');

-- Homonymes : deux « Thomas Petit » (103 et 111) et deux « Inès Garcia » (104 et 109).
-- advisor_id NULL pour 104, 108, 112, 116 et 117 (piège NOT IN + NULL).
-- Les étudiants 108 et 116 n'ont aucune inscription ; 108 n'a pas de filière.
INSERT INTO students (id, first_name, last_name, email, birth_date, department_id, advisor_id, created_at) VALUES
    (101, 'Alice',   'Morin',    'alice.morin@etu.example',      '2003-02-14', 12,   22,   '2023-09-04 09:00:00'),
    (102, 'Bilal',   'Ziani',    'bilal.ziani@etu.example',      '2004-06-02', 12,   23,   '2024-09-02 09:00:00'),
    (103, 'Thomas',  'Petit',    'thomas.petit@etu.example',     '2004-10-27', 12,   22,   '2024-09-02 09:10:00'),
    (104, 'Inès',    'Garcia',   'ines.garcia@etu.example',      '2005-01-08', 11,   NULL, '2025-09-01 09:00:00'),
    (105, 'Romain',  'Faure',    'romain.faure@etu.example',     '2003-04-19', 13,   28,   '2023-09-04 09:20:00'),
    (106, 'Zoé',     'Clément',  'zoe.clement@etu.example',      '2005-08-30', 11,   26,   '2025-09-01 09:15:00'),
    (107, 'Maxime',  'Henry',    'maxime.henry@etu.example',     '2003-12-11', 13,   27,   '2023-09-04 09:30:00'),
    (108, 'Louise',  'Barbier',  'louise.barbier@etu.example',   '2007-03-22', NULL, NULL, '2026-09-01 09:00:00'),
    (109, 'Inès',    'Garcia',   'ines.garcia2@etu.example',     '2004-05-05', 13,   28,   '2024-09-02 09:40:00'),
    (110, 'Gabriel', 'André',    'gabriel.andre@etu.example',    '2004-09-16', 12,   24,   '2024-09-02 09:50:00'),
    (111, 'Thomas',  'Petit',    'thomas.petit2@etu.example',    '2005-12-03', 11,   25,   '2025-09-01 09:30:00'),
    (112, 'Clara',   'Robin',    'clara.robin@etu.example',      '2004-07-07', 14,   NULL, '2025-09-01 09:45:00'),
    (113, 'Ethan',   'Picard',   'ethan.picard@etu.example',     '2006-01-29', 12,   22,   '2026-09-01 09:10:00'),
    (114, 'Lina',    'Masson',   'lina.masson@etu.example',      '2006-11-12', 11,   26,   '2026-09-01 09:20:00'),
    (115, 'Noah',    'Dupuis',   'noah.dupuis@etu.example',      '2003-03-03', 13,   27,   '2023-09-04 09:50:00'),
    (116, 'Eva',     'Lucas',    'eva.lucas@etu.example',        '2006-08-18', 12,   NULL, '2026-09-01 09:30:00'),
    (117, 'Malo',    'Renaud',   'malo.renaud@etu.example',      '2006-02-26', 11,   NULL, '2026-09-01 09:40:00'),
    (118, 'Anaïs',   'Gilbert',  'anais.gilbert@etu.example',    '2004-04-24', 12,   24,   '2024-09-02 10:00:00');

-- Prérequis : 41 <- 42 <- 43 ; 44 <- 45 <- 46 ; 45 <- 47 <- 48 ; 49 <- 50 <- 51.
-- Les cours 52 et 53 n'ont pas d'enseignant responsable (teacher_id NULL).
-- Les cours 43 et 51 n'ont aucune inscription ; le cours 48 n'a des inscrits
-- qu'en 2025, le cours 49 qu'en 2024 et 2025, le cours 50 qu'en 2024.
INSERT INTO courses (id, code, title, credits, department_id, teacher_id, prerequisite_id, created_at) VALUES
    (41, 'BIO101', 'Biologie cellulaire',        6, 11, 25,   NULL, '2010-06-01 12:00:00'),
    (42, 'BIO201', 'Génétique',                  6, 11, 26,   41,   '2012-06-01 12:00:00'),
    (43, 'BIO301', 'Génomique',                  4, 11, 26,   42,   '2026-06-01 12:00:00'),
    (44, 'INF110', 'Algorithmique',              6, 12, 21,   NULL, '2011-06-01 12:00:00'),
    (45, 'INF210', 'Programmation objet',        6, 12, 22,   44,   '2011-06-01 12:00:00'),
    (46, 'INF310', 'Compilation',                5, 12, 23,   45,   '2017-06-01 12:00:00'),
    (47, 'INF320', 'Systèmes d''exploitation',   5, 12, 24,   45,   '2022-06-01 12:00:00'),
    (48, 'INF410', 'Apprentissage automatique',  6, 12, 21,   47,   '2024-06-01 12:00:00'),
    (49, 'ECO101', 'Microéconomie',              6, 13, 27,   NULL, '2013-06-01 12:00:00'),
    (50, 'ECO201', 'Macroéconomie',              6, 13, 28,   49,   '2013-06-01 12:00:00'),
    (51, 'ECO301', 'Économétrie',                4, 13, 28,   50,   '2025-06-01 12:00:00'),
    (52, 'HIS101', 'Histoire contemporaine',     4, 14, NULL, NULL, '2016-06-01 12:00:00'),
    (53, 'HIS201', 'Histoire de l''art',         3, 14, NULL, NULL, '2019-06-01 12:00:00');

-- Redoublements : 103 refait le cours 44 (2024 puis 2025),
-- 107 refait le cours 49 (2024 puis 2025), 111 refait le cours 41 (2025 puis 2026).
-- Notes aux bornes du barème (9.99, 10.00, 15.99) pour tester les intervalles.
INSERT INTO enrollments (student_id, course_id, year, semester, grade, enrolled_on) VALUES
    -- 2024
    (105, 49, 2024, 1, 13.25, '2024-09-09'),
    (107, 49, 2024, 1,  8.75, '2024-09-09'),
    (115, 49, 2024, 1, 11.00, '2024-09-10'),
    (105, 50, 2024, 2, 14.50, '2025-01-20'),
    (107, 50, 2024, 2, 10.00, '2025-01-20'),
    (101, 44, 2024, 1, 17.00, '2024-09-09'),
    (103, 44, 2024, 1,  9.99, '2024-09-10'),
    -- 2025
    (103, 44, 2025, 1, 10.00, '2025-09-08'),
    (102, 44, 2025, 1, 15.99, '2025-09-08'),
    (110, 44, 2025, 1, 12.00, '2025-09-09'),
    (101, 45, 2025, 1, 18.50, '2025-09-08'),
    (101, 48, 2025, 2, 16.00, '2026-01-19'),
    (118, 48, 2025, 2, 14.00, '2026-01-19'),
    (104, 41, 2025, 1, 11.50, '2025-09-08'),
    (106, 41, 2025, 1, 13.75, '2025-09-08'),
    (111, 41, 2025, 1,  7.00, '2025-09-09'),
    (109, 49, 2025, 1, 15.00, '2025-09-08'),
    (107, 49, 2025, 1, 12.25, '2025-09-09'),
    -- 113 défaillant en 2025 (note NULL), réinscrit en 2026 : redoublant
    -- dont la note précédente est NULL (combined-05).
    (113, 42, 2025, 1, NULL,  '2025-09-08'),
    -- 2026
    (102, 45, 2026, 1, NULL,  '2026-09-07'),
    (103, 45, 2026, 1, 11.25, '2026-09-07'),
    (110, 45, 2026, 1, NULL,  '2026-09-08'),
    (113, 44, 2026, 1, 14.75, '2026-09-07'),
    (118, 44, 2026, 1, NULL,  '2026-09-08'),
    (101, 46, 2026, 1, 19.00, '2026-09-07'),
    (102, 47, 2026, 2, NULL,  '2026-11-16'),
    (110, 47, 2026, 2, NULL,  '2026-11-16'),
    (106, 42, 2026, 1, 15.50, '2026-09-07'),
    (104, 42, 2026, 1, NULL,  '2026-09-08'),
    (114, 41, 2026, 1, 12.50, '2026-09-07'),
    (111, 41, 2026, 1,  9.00, '2026-09-07'),
    (117, 41, 2026, 1, NULL,  '2026-09-09'),
    (112, 52, 2026, 1, 16.50, '2026-09-07'),
    (112, 53, 2026, 2, NULL,  '2026-11-17'),
    (109, 52, 2026, 1, 13.00, '2026-09-08'),
    (113, 42, 2026, 1, 12.75, '2026-09-08'),
    -- 102 repasse le cours 44 qu'il avait déjà validé (15.99 en 2025) :
    -- deux validations du même cours (combined-02, DISTINCT nécessaire).
    (102, 44, 2026, 1, 16.50, '2026-09-07');

-- Plusieurs examens pour certains cours (jusqu'à 3 pour le cours 45 en 2026).
INSERT INTO exams (id, course_id, year, name, exam_date, coefficient) VALUES
    (201, 49, 2024, 'Examen final',  '2025-01-10', 1.0),
    (202, 50, 2024, 'Partiel',       '2025-03-10', 0.5),
    (203, 50, 2024, 'Examen final',  '2025-06-02', 0.5),
    (204, 44, 2024, 'Examen final',  '2025-01-09', 1.0),
    (205, 44, 2025, 'Partiel',       '2025-10-15', 0.3),
    (206, 44, 2025, 'Examen final',  '2026-01-08', 0.7),
    (207, 41, 2025, 'Examen final',  '2026-01-09', 1.0),
    (208, 48, 2025, 'Projet',        '2026-05-29', 0.5),
    (209, 48, 2025, 'Examen final',  '2026-06-05', 0.5),
    (210, 44, 2026, 'Partiel',       '2026-10-14', 0.3),
    (211, 44, 2026, 'Examen final',  '2027-01-07', 0.7),
    (212, 45, 2026, 'Partiel',       '2026-10-16', 0.4),
    (213, 45, 2026, 'Projet',        '2026-12-11', 0.2),
    (214, 45, 2026, 'Examen final',  '2027-01-08', 0.4),
    (215, 41, 2026, 'Examen final',  '2027-01-11', 1.0),
    (216, 52, 2026, 'Dissertation',  '2026-12-04', 1.0),
    -- Session de rattrapage 2025 du cours 50, qui n'a aucun inscrit en 2025
    -- (using-natural-02 : un JOIN interne perd cet examen).
    (217, 50, 2025, 'Rattrapage',    '2026-06-22', 1.0);

-- Barème : table de référence, identique à seed.sql.
INSERT INTO grade_bands (letter, label, min_grade, max_grade) VALUES
    ('A', 'Très bien',  16.00, 20.00),
    ('B', 'Bien',       14.00, 15.99),
    ('C', 'Assez bien', 12.00, 13.99),
    ('D', 'Passable',   10.00, 11.99),
    ('F', 'Ajourné',     0.00,  9.99);
