-- =====================================================================
-- shop : données VISIBLES (bouton Run).
-- Cas limites : voir README.md.
-- =====================================================================

-- Arbre : 1 Électronique > 2 Informatique > 8 Ordinateurs portables (trois niveaux),
--         1 > 3 Audio ; 4 Maison > 5 Cuisine, 4 > 6 Jardin ; 7 Livres.
-- La catégorie 6 (Jardin) n'a aucun produit. La catégorie 1 (Électronique)
-- n'a aucun produit directement, seulement via ses sous-catégories.
INSERT INTO categories (id, name, parent_id, created_at) VALUES
    (1, 'Électronique',           NULL, '2020-01-10 09:00:00'),
    (2, 'Informatique',           1,    '2020-01-10 09:05:00'),
    (3, 'Audio',                  1,    '2020-01-10 09:10:00'),
    (4, 'Maison',                 NULL, '2020-02-01 09:00:00'),
    (5, 'Cuisine',                4,    '2020-02-01 09:05:00'),
    (6, 'Jardin',                 4,    '2021-03-15 09:00:00'),
    (7, 'Livres',                 NULL, '2020-05-20 09:00:00'),
    (8, 'Ordinateurs portables',  2,    '2022-06-01 09:00:00');

-- Produits 9 et 10 : sans catégorie (category_id NULL).
-- Produits 10 et 11 : jamais vendus.
INSERT INTO products (id, name, category_id, price, created_at) VALUES
    (1,  'Ordinateur portable Pro 14', 8,    1299.00, '2024-09-01 10:00:00'),
    (2,  'Souris sans fil',            2,      24.90, '2021-01-15 10:00:00'),
    (3,  'Clavier mécanique',          2,      89.00, '2022-03-01 10:00:00'),
    (4,  'Casque audio',               3,     149.00, '2023-05-10 10:00:00'),
    (5,  'Enceinte Bluetooth',         3,      59.90, '2023-06-01 10:00:00'),
    (6,  'Bouilloire',                 5,      34.50, '2021-10-01 10:00:00'),
    (7,  'Robot pâtissier',            5,     399.00, '2022-11-15 10:00:00'),
    (8,  'Roman policier',             7,      12.90, '2025-02-01 10:00:00'),
    (9,  'Câble USB-C',                NULL,    9.90, '2021-01-15 10:00:00'),
    (10, 'Carte cadeau 50 €',          NULL,   50.00, '2024-11-01 10:00:00'),
    (11, 'Lampe de bureau',            4,      39.00, '2026-09-15 10:00:00'),
    (12, 'Webcam HD',                  2,      69.00, '2023-01-20 10:00:00');

-- Gammes de prix (bornes incluses).
INSERT INTO price_bands (id, name, min_price, max_price) VALUES
    (1, 'Petit prix',       0.00,   29.99),
    (2, 'Milieu de gamme', 30.00,  199.99),
    (3, 'Haut de gamme',  200.00, 9999.99);

-- Paliers de fidélité : le palier 4 n'a pas de plafond (max_points NULL).
INSERT INTO loyalty_tiers (id, name, min_points, max_points) VALUES
    (1, 'Bronze',     0,  499),
    (2, 'Argent',   500, 1999),
    (3, 'Or',      2000, 4999),
    (4, 'Platine', 5000, NULL);

-- Homonymes : deux « Julie Bernard » (1 à Lyon, 3 à Lille).
-- Parrainage : 1 <- 2 <- 4 (trois niveaux), 1 <- 8, 5 <- 6, 9 <- 10.
-- referred_by NULL pour 1, 3, 5, 7 et 9.
-- Clients 6, 7 et 10 : aucune commande. Client 5 : palier Platine (5200 points).
INSERT INTO customers (id, first_name, last_name, email, city, loyalty_points, referred_by, created_at) VALUES
    (1,  'Julie',     'Bernard',   'julie.bernard@mail.example',    'Lyon',      1200, NULL, '2023-04-02 14:00:00'),
    (2,  'Karim',     'Saidi',     'karim.saidi@mail.example',      'Paris',      350, 1,    '2024-01-18 18:30:00'),
    (3,  'Julie',     'Bernard',   'j.bernard59@mail.example',      'Lille',       80, NULL, '2025-11-05 20:15:00'),
    (4,  'Olivier',   'Chevalier', 'olivier.chevalier@mail.example','Paris',        0, 2,    '2026-06-20 11:00:00'),
    (5,  'Amélie',    'Roy',       'amelie.roy@mail.example',       'Nantes',    5200, NULL, '2022-09-09 09:45:00'),
    (6,  'Bruno',     'Lemaire',   'bruno.lemaire@mail.example',    'Lyon',        40, 5,    '2025-02-14 16:00:00'),
    (7,  'Sofia',     'Costa',     'sofia.costa@mail.example',      'Marseille',    0, NULL, '2026-10-01 08:20:00'),
    (8,  'Victor',    'Blanc',     'victor.blanc@mail.example',     'Bordeaux',   900, 1,    '2024-07-07 13:10:00'),
    (9,  'Camille',   'Perrin',    'camille.perrin@mail.example',   'Paris',     2600, NULL, '2023-12-24 10:00:00'),
    (10, 'Léo',       'Gauthier',  'leo.gauthier@mail.example',     'Lyon',         0, 9,    '2026-11-12 19:00:00');

-- Commande 4 : annulée. Commandes 9 et 10 : en attente, sans paiement.
-- Commande 12 : passée en 2025.
INSERT INTO orders (id, customer_id, order_date, status, created_at) VALUES
    (1,  1, '2026-01-15', 'delivered', '2026-01-15 10:12:00'),
    (2,  2, '2026-02-03', 'delivered', '2026-02-03 21:40:00'),
    (3,  1, '2026-03-10', 'delivered', '2026-03-10 08:05:00'),
    (4,  3, '2026-03-12', 'cancelled', '2026-03-12 22:30:00'),
    (5,  5, '2026-04-01', 'delivered', '2026-04-01 12:00:00'),
    (6,  5, '2026-05-20', 'shipped',   '2026-05-20 17:25:00'),
    (7,  8, '2026-06-05', 'delivered', '2026-06-05 09:50:00'),
    (8,  9, '2026-06-18', 'delivered', '2026-06-18 14:35:00'),
    (9,  4, '2026-07-02', 'pending',   '2026-07-02 23:10:00'),
    (10, 2, '2026-11-25', 'pending',   '2026-11-25 07:45:00'),
    (11, 9, '2026-11-28', 'shipped',   '2026-11-28 15:00:00'),
    (12, 5, '2025-12-20', 'delivered', '2025-12-20 11:30:00');

-- unit_price = prix payé : remisé pendant une promotion (lignes (1,2), (2,4),
-- (5,7), (10,5), (11,2)), sinon égal au prix catalogue.
INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
    (1,  2,  2,   19.92),
    (1,  8,  1,   12.90),
    (2,  4,  1,  134.10),
    (2,  9,  3,    9.90),
    (3,  1,  1, 1299.00),
    (3,  2,  1,   24.90),
    (3,  9,  2,    9.90),
    (4,  7,  1,  399.00),
    (5,  6,  1,   34.50),
    (5,  7,  1,  359.10),
    (6,  5,  2,   59.90),
    (7,  3,  1,   89.00),
    (7,  12, 1,   69.00),
    (8,  1,  1, 1299.00),
    (8,  4,  1,  149.00),
    (9,  8,  3,   12.90),
    (10, 5,  1,   44.93),
    (11, 3,  1,   89.00),
    (11, 2,  2,   17.43),
    (12, 4,  1,  149.00);

-- Paiements fractionnés : commande 3 (2 paiements), 5 (2), 8 (3).
-- Aucun paiement pour les commandes 4, 9 et 10.
-- Chaque commande payée l'est intégralement (somme des paiements = total des lignes).
INSERT INTO payments (id, order_id, amount, method, paid_at) VALUES
    (1,  1,    52.74, 'card',      '2026-01-15 10:13:00'),
    (2,  2,   163.80, 'paypal',    '2026-02-03 21:42:00'),
    (3,  3,  1000.00, 'card',      '2026-03-10 08:06:00'),
    (4,  3,   343.70, 'gift_card', '2026-03-10 08:07:00'),
    (5,  5,   200.00, 'card',      '2026-04-01 12:01:00'),
    (6,  5,   193.60, 'card',      '2026-05-01 12:01:00'),
    (7,  6,   119.80, 'paypal',    '2026-05-20 17:26:00'),
    (8,  7,   158.00, 'card',      '2026-06-05 09:51:00'),
    (9,  8,   500.00, 'card',      '2026-06-18 14:36:00'),
    (10, 8,   500.00, 'card',      '2026-07-18 14:36:00'),
    (11, 8,   448.00, 'transfer',  '2026-08-18 09:00:00'),
    (12, 11,  123.86, 'card',      '2026-11-28 15:01:00'),
    (13, 12,  149.00, 'card',      '2025-12-20 11:31:00');

-- Promotions 6 et 7 se chevauchent sur le produit 4 (du 1er au 5 février) :
-- la commande 2 du 3 février correspond aux DEUX promotions.
-- Promotions 4 et 5 portent le même nom (« Black Friday »).
-- Promotion 3 : aucune vente du produit pendant la période.
-- Promotion 8 : porte sur un produit jamais vendu.
INSERT INTO promotions (id, name, product_id, discount_pct, start_date, end_date, created_at) VALUES
    (1, 'Soldes d''hiver',    2, 20.00, '2026-01-07', '2026-02-03', '2025-12-15 09:00:00'),
    (2, 'Printemps cuisine',  7, 10.00, '2026-03-25', '2026-04-15', '2026-03-01 09:00:00'),
    (3, 'Rentrée tech',       3, 15.00, '2026-08-25', '2026-09-15', '2026-08-01 09:00:00'),
    (4, 'Black Friday',       5, 25.00, '2026-11-23', '2026-11-30', '2026-11-01 09:00:00'),
    (5, 'Black Friday',       2, 30.00, '2026-11-23', '2026-11-30', '2026-11-01 09:00:00'),
    (6, 'Fidélité casque',    4, 10.00, '2026-01-20', '2026-02-10', '2026-01-10 09:00:00'),
    (7, 'Flash casque',       4,  5.00, '2026-02-01', '2026-02-05', '2026-01-28 09:00:00'),
    (8, 'Lancement lampe',   11, 15.00, '2026-10-01', '2026-10-31', '2026-09-20 09:00:00');
