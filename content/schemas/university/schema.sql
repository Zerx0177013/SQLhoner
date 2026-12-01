-- =====================================================================
-- Schéma « university » : départements, enseignants, étudiants, cours,
-- inscriptions, examens et barème des mentions.
-- PostgreSQL uniquement. Les identifiants sont fixés explicitement dans
-- les fichiers seed (pas de SERIAL) pour que les résultats soient stables.
-- =====================================================================

-- Permet de rejouer le script sur une base existante.
DROP TABLE IF EXISTS exams       CASCADE;
DROP TABLE IF EXISTS enrollments CASCADE;
DROP TABLE IF EXISTS courses     CASCADE;
DROP TABLE IF EXISTS students    CASCADE;
DROP TABLE IF EXISTS teachers    CASCADE;
DROP TABLE IF EXISTS departments CASCADE;
DROP TABLE IF EXISTS grade_bands CASCADE;

-- Départements de l'université.
-- `name` et `created_at` existent aussi dans d'autres tables : piège NATURAL JOIN.
CREATE TABLE departments (
    id          integer      PRIMARY KEY,
    name        text         NOT NULL UNIQUE,
    building    text         NOT NULL,
    created_at  timestamp    NOT NULL
);

-- Enseignants. `department_id` peut être NULL (vacataire rattaché à aucun
-- département). `supervisor_id` forme une hiérarchie dans la même table
-- (auto-jointure) ; NULL = pas de responsable.
CREATE TABLE teachers (
    id             integer   PRIMARY KEY,
    first_name     text      NOT NULL,
    last_name      text      NOT NULL,
    email          text      NOT NULL UNIQUE,
    department_id  integer   REFERENCES departments (id),
    supervisor_id  integer   REFERENCES teachers (id),
    hired_on       date      NOT NULL,
    created_at     timestamp NOT NULL,
    CHECK (supervisor_id IS NULL OR supervisor_id <> id)
);

-- Étudiants. Homonymes possibles (même prénom + nom) : seul `id` (ou
-- `email`) identifie un étudiant. `department_id` = filière principale,
-- NULL si l'étudiant n'a pas encore choisi. `advisor_id` = enseignant
-- référent, NULL si aucun (colonne utile pour le piège NOT IN + NULL).
CREATE TABLE students (
    id             integer   PRIMARY KEY,
    first_name     text      NOT NULL,
    last_name      text      NOT NULL,
    email          text      NOT NULL UNIQUE,
    birth_date     date      NOT NULL,
    department_id  integer   REFERENCES departments (id),
    advisor_id     integer   REFERENCES teachers (id),
    created_at     timestamp NOT NULL
);

-- Cours. Chaque cours appartient à un département. `teacher_id` = enseignant
-- responsable, NULL si le poste n'est pas pourvu. `prerequisite_id` = cours
-- prérequis (hiérarchie dans la même table), NULL si aucun.
CREATE TABLE courses (
    id               integer   PRIMARY KEY,
    code             text      NOT NULL UNIQUE,
    title            text      NOT NULL,
    credits          integer   NOT NULL CHECK (credits > 0),
    department_id    integer   NOT NULL REFERENCES departments (id),
    teacher_id       integer   REFERENCES teachers (id),
    prerequisite_id  integer   REFERENCES courses (id),
    created_at       timestamp NOT NULL,
    CHECK (prerequisite_id IS NULL OR prerequisite_id <> id)
);

-- Inscriptions : table d'association plusieurs-à-plusieurs entre étudiants
-- et cours. Un étudiant peut se réinscrire au même cours une autre année
-- (redoublement), d'où la clé (student_id, course_id, year).
-- `grade` est NULL tant que la note n'est pas saisie.
CREATE TABLE enrollments (
    student_id   integer       NOT NULL REFERENCES students (id),
    course_id    integer       NOT NULL REFERENCES courses (id),
    year         integer       NOT NULL CHECK (year BETWEEN 2000 AND 2100),
    semester     smallint      NOT NULL CHECK (semester IN (1, 2)),
    grade        numeric(4, 2) CHECK (grade BETWEEN 0 AND 20),
    enrolled_on  date          NOT NULL,
    PRIMARY KEY (student_id, course_id, year)
);

-- Examens d'un cours (0, 1 ou plusieurs par cours et par année).
-- Joindre courses + enrollments + exams provoque un fan-out.
CREATE TABLE exams (
    id           integer       PRIMARY KEY,
    course_id    integer       NOT NULL REFERENCES courses (id),
    year         integer       NOT NULL,
    name         text          NOT NULL,
    exam_date    date          NOT NULL,
    coefficient  numeric(3, 1) NOT NULL CHECK (coefficient > 0)
);

-- Barème des mentions : intervalles de notes, bornes INCLUSES
-- (min_grade <= grade <= max_grade). Les notes ont 2 décimales, donc
-- 9.99 et 10.00 tombent dans deux tranches différentes, sans trou ni
-- chevauchement. Sert aux jointures non-équi (BETWEEN).
CREATE TABLE grade_bands (
    letter     char(1)       PRIMARY KEY,
    label      text          NOT NULL,
    min_grade  numeric(4, 2) NOT NULL,
    max_grade  numeric(4, 2) NOT NULL,
    CHECK (min_grade <= max_grade)
);
