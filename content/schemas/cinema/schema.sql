-- =====================================================================
-- Schéma « cinema » : un cinéma de quartier. Films, genres, personnes
-- (réalisateurs et acteurs), salles, séances, tranches horaires de tarif,
-- clients et billets.
-- PostgreSQL uniquement. Les identifiants sont fixés explicitement dans
-- les fichiers seed (pas de SERIAL) pour que les résultats soient stables.
-- =====================================================================

-- Permet de rejouer le script sur une base existante.
DROP TABLE IF EXISTS tickets      CASCADE;
DROP TABLE IF EXISTS screenings   CASCADE;
DROP TABLE IF EXISTS credits      CASCADE;
DROP TABLE IF EXISTS movie_genres CASCADE;
DROP TABLE IF EXISTS movies       CASCADE;
DROP TABLE IF EXISTS genres       CASCADE;
DROP TABLE IF EXISTS people       CASCADE;
DROP TABLE IF EXISTS rooms        CASCADE;
DROP TABLE IF EXISTS time_slots   CASCADE;
DROP TABLE IF EXISTS customers    CASCADE;

-- Genres de films. `id`, `name` et `created_at` existent aussi dans
-- d'autres tables : piège NATURAL JOIN.
CREATE TABLE genres (
    id          integer   PRIMARY KEY,
    name        text      NOT NULL UNIQUE,
    created_at  timestamp NOT NULL
);

-- Films. `sequel_of` pointe vers le film précédent d'une saga
-- (NULL = premier film ou film isolé) : hiérarchie pour l'auto-jointure.
-- Le titre n'est PAS unique : deux films différents peuvent porter le
-- même titre (homonymes).
CREATE TABLE movies (
    id            integer   PRIMARY KEY,
    title         text      NOT NULL,
    release_year  integer   NOT NULL,
    duration_min  integer   NOT NULL CHECK (duration_min > 0),
    sequel_of     integer   REFERENCES movies (id),
    created_at    timestamp NOT NULL,
    CHECK (sequel_of IS NULL OR sequel_of <> id)
);

-- Association plusieurs-à-plusieurs films <-> genres.
CREATE TABLE movie_genres (
    movie_id  integer NOT NULL REFERENCES movies (id),
    genre_id  integer NOT NULL REFERENCES genres (id),
    PRIMARY KEY (movie_id, genre_id)
);

-- Personnes du cinéma (réalisateurs, acteurs). Le nom n'est pas unique
-- (homonymes). `birth_year` peut être inconnu (NULL).
CREATE TABLE people (
    id          integer   PRIMARY KEY,
    name        text      NOT NULL,
    birth_year  integer,
    created_at  timestamp NOT NULL
);

-- Participation d'une personne à un film, avec son rôle. Une même personne
-- peut avoir deux rôles dans le même film (réalisatrice ET actrice).
-- `character_name` : nom du personnage, NULL pour un réalisateur.
CREATE TABLE credits (
    movie_id        integer NOT NULL REFERENCES movies (id),
    person_id       integer NOT NULL REFERENCES people (id),
    role            text    NOT NULL CHECK (role IN ('director', 'actor')),
    character_name  text,
    PRIMARY KEY (movie_id, person_id, role),
    CHECK (role = 'actor' OR character_name IS NULL)
);

-- Salles du cinéma.
CREATE TABLE rooms (
    id          integer   PRIMARY KEY,
    name        text      NOT NULL UNIQUE,
    capacity    integer   NOT NULL CHECK (capacity > 0),
    created_at  timestamp NOT NULL
);

-- Tranches horaires de tarif : intervalle SEMI-OUVERT
-- [start_time, end_time[ sur l'heure de début de la séance.
-- ATTENTION : la dernière tranche (« Nuit ») a `end_time` NULL (jusqu'à la
-- fermeture). Un BETWEEN compte deux fois une séance qui commence pile
-- sur une borne, et perd les séances de la tranche sans fin.
CREATE TABLE time_slots (
    id          integer        PRIMARY KEY,
    name        text           NOT NULL UNIQUE,
    start_time  time           NOT NULL,
    end_time    time,
    base_price  numeric(6, 2)  NOT NULL CHECK (base_price >= 0),
    CHECK (end_time IS NULL OR start_time < end_time)
);

-- Séances : un film dans une salle, de `starts_at` à `ends_at`
-- (ends_at = starts_at + durée du film). Deux séances d'une même salle
-- PEUVENT se chevaucher (erreurs de planning volontaires).
CREATE TABLE screenings (
    id          integer   PRIMARY KEY,
    movie_id    integer   NOT NULL REFERENCES movies (id),
    room_id     integer   NOT NULL REFERENCES rooms (id),
    starts_at   timestamp NOT NULL,
    ends_at     timestamp NOT NULL,
    created_at  timestamp NOT NULL,
    CHECK (starts_at < ends_at)
);

-- Clients ayant un compte. Homonymes possibles ; e-mail unique.
CREATE TABLE customers (
    id          integer   PRIMARY KEY,
    first_name  text      NOT NULL,
    last_name   text      NOT NULL,
    email       text      NOT NULL UNIQUE,
    city        text      NOT NULL,
    created_at  timestamp NOT NULL
);

-- Billets vendus. `customer_id` NULL = achat anonyme au guichet
-- (piège NOT IN + NULL). Prix : tarif `full` = base_price de la tranche
-- horaire de la séance, `reduced` = base_price - 2.00, `child` = 5.00.
CREATE TABLE tickets (
    id            integer       PRIMARY KEY,
    screening_id  integer       NOT NULL REFERENCES screenings (id),
    customer_id   integer       REFERENCES customers (id),
    seat          text          NOT NULL,
    fare          text          NOT NULL CHECK (fare IN ('full', 'reduced', 'child')),
    price         numeric(6, 2) NOT NULL CHECK (price >= 0),
    sold_at       timestamp     NOT NULL,
    UNIQUE (screening_id, seat)
);
