-- =====================================================================
-- Schéma « shop » : boutique en ligne. Catégories, produits, clients,
-- commandes, lignes de commande, paiements, promotions, paliers de
-- fidélité et gammes de prix.
-- PostgreSQL uniquement. Les identifiants sont fixés explicitement dans
-- les fichiers seed (pas de SERIAL) pour que les résultats soient stables.
-- =====================================================================

-- Permet de rejouer le script sur une base existante.
DROP TABLE IF EXISTS payments      CASCADE;
DROP TABLE IF EXISTS order_items   CASCADE;
DROP TABLE IF EXISTS orders        CASCADE;
DROP TABLE IF EXISTS promotions    CASCADE;
DROP TABLE IF EXISTS products      CASCADE;
DROP TABLE IF EXISTS categories    CASCADE;
DROP TABLE IF EXISTS customers     CASCADE;
DROP TABLE IF EXISTS loyalty_tiers CASCADE;
DROP TABLE IF EXISTS price_bands   CASCADE;

-- Catégories, organisées en arbre : `parent_id` NULL = catégorie racine.
-- `id`, `name` et `created_at` existent aussi dans products, customers… :
-- piège NATURAL JOIN.
CREATE TABLE categories (
    id          integer   PRIMARY KEY,
    name        text      NOT NULL,
    parent_id   integer   REFERENCES categories (id),
    created_at  timestamp NOT NULL,
    CHECK (parent_id IS NULL OR parent_id <> id)
);

-- Produits du catalogue. `category_id` peut être NULL (produit non classé) :
-- colonne utile pour le piège NOT IN + NULL. `price` = prix catalogue actuel.
CREATE TABLE products (
    id           integer        PRIMARY KEY,
    name         text           NOT NULL,
    category_id  integer        REFERENCES categories (id),
    price        numeric(10, 2) NOT NULL CHECK (price >= 0),
    created_at   timestamp      NOT NULL
);

-- Gammes de prix : intervalles de prix, bornes INCLUSES
-- (min_price <= price <= max_price), sans trou ni chevauchement pour des
-- prix à 2 décimales. Sert aux jointures non-équi.
CREATE TABLE price_bands (
    id         integer        PRIMARY KEY,
    name       text           NOT NULL UNIQUE,
    min_price  numeric(10, 2) NOT NULL,
    max_price  numeric(10, 2) NOT NULL,
    CHECK (min_price <= max_price)
);

-- Paliers de fidélité : intervalles de points, bornes INCLUSES.
-- ATTENTION : le palier le plus élevé a `max_points` NULL (pas de plafond).
-- Une jointure `points BETWEEN min_points AND max_points` perd donc les
-- clients de ce palier : il faut gérer le NULL (COALESCE ou OR … IS NULL).
CREATE TABLE loyalty_tiers (
    id          integer PRIMARY KEY,
    name        text    NOT NULL UNIQUE,
    min_points  integer NOT NULL,
    max_points  integer,
    CHECK (max_points IS NULL OR min_points <= max_points)
);

-- Clients. Homonymes possibles (même prénom + nom) : seul `id` (ou `email`)
-- identifie un client. `referred_by` = client parrain (hiérarchie dans la
-- même table), NULL si le client n'a pas été parrainé.
CREATE TABLE customers (
    id              integer   PRIMARY KEY,
    first_name      text      NOT NULL,
    last_name       text      NOT NULL,
    email           text      NOT NULL UNIQUE,
    city            text      NOT NULL,
    loyalty_points  integer   NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
    referred_by     integer   REFERENCES customers (id),
    created_at      timestamp NOT NULL,
    CHECK (referred_by IS NULL OR referred_by <> id)
);

-- Commandes. Une commande appartient toujours à un client.
-- status : 'pending' (pas encore payée), 'shipped', 'delivered', 'cancelled'.
CREATE TABLE orders (
    id           integer   PRIMARY KEY,
    customer_id  integer   NOT NULL REFERENCES customers (id),
    order_date   date      NOT NULL,
    status       text      NOT NULL
                 CHECK (status IN ('pending', 'shipped', 'delivered', 'cancelled')),
    created_at   timestamp NOT NULL
);

-- Lignes de commande : table d'association plusieurs-à-plusieurs entre
-- commandes et produits. `unit_price` = prix réellement payé, qui peut
-- différer du prix catalogue actuel (promotion, changement de prix).
CREATE TABLE order_items (
    order_id    integer        NOT NULL REFERENCES orders (id),
    product_id  integer        NOT NULL REFERENCES products (id),
    quantity    integer        NOT NULL CHECK (quantity > 0),
    unit_price  numeric(10, 2) NOT NULL CHECK (unit_price >= 0),
    PRIMARY KEY (order_id, product_id)
);

-- Paiements : 0, 1 ou plusieurs par commande (paiement fractionné).
-- Joindre orders + order_items + payments provoque un fan-out : les montants
-- sont multipliés si on agrège après la jointure.
CREATE TABLE payments (
    id        integer        PRIMARY KEY,
    order_id  integer        NOT NULL REFERENCES orders (id),
    amount    numeric(10, 2) NOT NULL CHECK (amount > 0),
    method    text           NOT NULL
              CHECK (method IN ('card', 'paypal', 'gift_card', 'transfer')),
    paid_at   timestamp      NOT NULL
);

-- Promotions sur un produit, valables du `start_date` au `end_date` INCLUS.
-- Deux promotions d'un même produit peuvent se chevaucher : une jointure
-- non-équi sur la date de commande peut alors dupliquer une ligne.
-- Plusieurs promotions peuvent porter le même nom (ex. « Black Friday »).
CREATE TABLE promotions (
    id            integer      PRIMARY KEY,
    name          text         NOT NULL,
    product_id    integer      NOT NULL REFERENCES products (id),
    discount_pct  numeric(5, 2) NOT NULL CHECK (discount_pct > 0 AND discount_pct < 100),
    start_date    date         NOT NULL,
    end_date      date         NOT NULL,
    created_at    timestamp    NOT NULL,
    CHECK (start_date <= end_date)
);
