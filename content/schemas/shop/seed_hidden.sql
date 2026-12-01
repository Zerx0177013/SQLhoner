-- =====================================================================
-- shop : données CACHÉES (bouton Submit).
-- Mêmes tables et mêmes cas limites que seed.sql, mais avec d'autres
-- identifiants, d'autres valeurs et un peu plus de lignes, pour qu'une
-- requête codée en dur sur les données visibles échoue.
-- =====================================================================

-- Arbre : 31 Sport > 32 Vélo > 33 Accessoires vélo (trois niveaux), 31 > 34 Running ;
--         35 Jeux > 36 Jeux de société, 35 > 37 Jeux vidéo > 39 Consoles ; 38 Papeterie.
-- Catégories sans aucun produit : 37 (Jeux vidéo, seulement via 39) et 38 (Papeterie).
-- La catégorie 35 (Jeux) n'a aucun produit directement.
INSERT INTO categories (id, name, parent_id, created_at) VALUES
    (31, 'Sport',             NULL, '2019-03-01 09:00:00'),
    (32, 'Vélo',              31,   '2019-03-01 09:05:00'),
    (33, 'Accessoires vélo',  32,   '2020-04-12 09:00:00'),
    (34, 'Running',           31,   '2019-03-01 09:10:00'),
    (35, 'Jeux',              NULL, '2019-11-20 09:00:00'),
    (36, 'Jeux de société',   35,   '2019-11-20 09:05:00'),
    (37, 'Jeux vidéo',        35,   '2021-06-01 09:00:00'),
    (38, 'Papeterie',         NULL, '2025-01-08 09:00:00'),
    (39, 'Consoles',          37,   '2021-06-01 09:05:00');

-- Produits 106, 113 et 114 : sans catégorie (category_id NULL).
-- Produits 111, 113, 115 et 118 : jamais vendus.
-- Produit 119 : vendu uniquement dans une commande annulée (504, février 2026).
-- Prix aux bornes des gammes : 29.99 (103), 30.00 (112), 200.00 (117).
-- Prix exactement à 100.00 : 118 (piège < 100 / <= 100).
INSERT INTO products (id, name, category_id, price, created_at) VALUES
    (101, 'Vélo de ville',         32,    549.00, '2023-03-01 10:00:00'),
    (102, 'Casque vélo',           33,     45.00, '2022-04-01 10:00:00'),
    (103, 'Antivol en U',          33,     29.99, '2022-04-01 10:00:00'),
    (104, 'Chaussures de trail',   34,    129.00, '2024-02-15 10:00:00'),
    (105, 'Montre GPS',            34,    249.00, '2024-05-01 10:00:00'),
    (106, 'Gourde isotherme',      NULL,   19.50, '2023-06-10 10:00:00'),
    (108, 'Jeu de cartes',         36,      9.00, '2020-10-01 10:00:00'),
    (109, 'Console portable',      39,    299.00, '2025-09-01 10:00:00'),
    (110, 'Manette sans fil',      39,     59.00, '2025-09-01 10:00:00'),
    (111, 'Puzzle 1000 pièces',    36,     39.90, '2021-12-01 10:00:00'),
    -- 107 est inséré APRÈS 111 (même prix 39.90, catégorie 36) : sans
    -- départage par id, un top-1 par prix renvoie 111 au lieu de 107.
    (107, 'Jeu Les Colons',        36,     39.90, '2020-10-01 10:00:00'),
    (112, 'Pompe à vélo',          33,     30.00, '2022-04-01 10:00:00'),
    (113, 'Sac à dos 30 L',        NULL,   65.00, '2026-03-01 10:00:00'),
    (114, 'Lunettes de soleil',    NULL,   89.00, '2024-04-20 10:00:00'),
    (115, 'Tapis de yoga',         31,     25.00, '2025-01-05 10:00:00'),
    (116, 'Jeu vidéo d''aventure', 39,     69.99, '2025-10-15 10:00:00'),
    (117, 'Trottinette électrique', 32,   200.00, '2025-04-01 10:00:00'),
    (118, 'Veste de running',      34,    100.00, '2025-09-15 10:00:00'),
    (119, 'Dés en bois',           36,     12.00, '2024-11-02 10:00:00');

-- Gammes de prix : mêmes bornes que seed.sql, autres identifiants,
-- plus une gamme 14 « Luxe » qui ne contient AUCUN produit (piège INNER JOIN).
INSERT INTO price_bands (id, name, min_price, max_price) VALUES
    (11, 'Petit prix',          0.00,   29.99),
    (12, 'Milieu de gamme',    30.00,  199.99),
    (13, 'Haut de gamme',     200.00, 9999.99),
    (14, 'Luxe',            10000.00, 99999.99);

-- Paliers de fidélité : mêmes bornes que seed.sql, autres identifiants.
-- Le palier 24 n'a pas de plafond (max_points NULL).
INSERT INTO loyalty_tiers (id, name, min_points, max_points) VALUES
    (21, 'Bronze',     0,  499),
    (22, 'Argent',   500, 1999),
    (23, 'Or',      2000, 4999),
    (24, 'Platine', 5000, NULL);

-- Homonymes : deux « Nicolas Robert » (201 Toulouse, 203 Paris) et
-- deux « Marie Laurent » (202 Lyon, 214 Bordeaux).
-- Parrainage : 201 <- 202 <- 204 <- 205 (quatre niveaux), 202 <- 212,
-- 203 <- 207, 208 <- 210 <- 213. referred_by NULL pour 201, 203, 206, 208, 209, 211, 214, 215.
-- Clients 207, 209, 211 et 213 : aucune commande.
-- Points aux bornes des paliers : 499 (205), 500 (206), 1999 (212), 5000 (210).
-- Clients au palier Platine (max NULL) : 203 (12400 points, au-delà de 9999) et 210.
-- Mêmes points dans la même ville, avec une commande livrée chacun :
-- 208 et 215 (Strasbourg, 3000 points) : piège SUM(DISTINCT loyalty_points).
INSERT INTO customers (id, first_name, last_name, email, city, loyalty_points, referred_by, created_at) VALUES
    (201, 'Nicolas',  'Robert',  'nicolas.robert@mail.example',   'Toulouse',    300, NULL, '2022-05-11 10:00:00'),
    (202, 'Marie',    'Laurent', 'marie.laurent@mail.example',    'Lyon',       1500, 201,  '2023-02-03 18:00:00'),
    (203, 'Nicolas',  'Robert',  'nico.robert75@mail.example',    'Paris',     12400, NULL, '2021-08-30 12:30:00'),
    (204, 'Sami',     'Haddad',  'sami.haddad@mail.example',      'Lille',         0, 202,  '2025-12-01 09:15:00'),
    (205, 'Anna',     'Weber',   'anna.weber@mail.example',       'Strasbourg',  499, 204,  '2026-01-20 20:00:00'),
    (206, 'Paul',     'Durand',  'paul.durand@mail.example',      'Nice',        500, NULL, '2024-03-14 07:45:00'),
    (207, 'Lola',     'Morel',   'lola.morel@mail.example',       'Rennes',        0, 203,  '2026-08-08 08:08:00'),
    (208, 'Hugo',     'Fischer', 'hugo.fischer@mail.example',     'Strasbourg', 3000, NULL, '2022-12-01 16:20:00'),
    (209, 'Jeanne',   'Simon',   'jeanne.simon@mail.example',     'Toulouse',      0, NULL, '2026-11-30 22:00:00'),
    (210, 'Yasmine',  'Kaci',    'yasmine.kaci@mail.example',     'Paris',      5000, 208,  '2023-06-06 11:11:00'),
    (211, 'Théo',     'Lambert', 'theo.lambert@mail.example',     'Nantes',      120, NULL, '2025-05-05 15:00:00'),
    (212, 'Rose',     'Michel',  'rose.michel@mail.example',      'Lyon',       1999, 202,  '2024-10-10 10:10:00'),
    (213, 'Ilan',     'Cohen',   'ilan.cohen@mail.example',       'Paris',        60, 210,  '2026-04-04 14:40:00'),
    (214, 'Marie',    'Laurent', 'marie.laurent33@mail.example',  'Bordeaux',     20, NULL, '2026-02-17 17:00:00'),
    (215, 'Clara',    'Petit',   'clara.petit@mail.example',      'Strasbourg', 3000, NULL, '2024-01-15 13:00:00');

-- Commandes 504 et 516 : annulées. Commandes 511 et 514 : en attente, sans paiement.
-- Commandes 515 et 520 : passées en 2025 (520 au premier trimestre 2025).
-- Commande 518 : deux produits à plus de 200 € (105 et 109) : fan-out.
-- Commande 519 : un produit à exactement 200.00 (117), aucun autre à plus de 200 €.
INSERT INTO orders (id, customer_id, order_date, status, created_at) VALUES
    (501, 201, '2026-01-09', 'delivered', '2026-01-09 09:30:00'),
    (502, 202, '2026-01-28', 'delivered', '2026-01-28 19:05:00'),
    (503, 203, '2026-02-14', 'delivered', '2026-02-14 08:00:00'),
    (504, 203, '2026-02-15', 'cancelled', '2026-02-15 13:20:00'),
    (505, 205, '2026-03-03', 'delivered', '2026-03-03 18:45:00'),
    (506, 206, '2026-04-22', 'delivered', '2026-04-22 06:55:00'),
    (507, 208, '2026-05-09', 'delivered', '2026-05-09 21:10:00'),
    (508, 202, '2026-06-30', 'shipped',   '2026-06-30 12:00:00'),
    (509, 210, '2026-07-14', 'delivered', '2026-07-14 10:30:00'),
    (510, 212, '2026-09-01', 'delivered', '2026-09-01 16:16:00'),
    (511, 204, '2026-09-03', 'pending',   '2026-09-03 23:59:00'),
    (512, 203, '2026-10-10', 'delivered', '2026-10-10 11:00:00'),
    (513, 214, '2026-11-24', 'shipped',   '2026-11-24 07:30:00'),
    (514, 208, '2026-11-27', 'pending',   '2026-11-27 20:20:00'),
    (515, 201, '2025-11-29', 'delivered', '2025-11-29 14:00:00'),
    (516, 210, '2026-11-29', 'cancelled', '2026-11-29 09:00:00'),
    (517, 205, '2026-11-30', 'delivered', '2026-11-30 18:00:00'),
    (518, 215, '2026-05-20', 'delivered', '2026-05-20 15:30:00'),
    (519, 206, '2026-06-12', 'shipped',   '2026-06-12 10:45:00'),
    (520, 201, '2025-02-20', 'delivered', '2025-02-20 17:10:00'),
    -- Ex-æquo de date (13-lateral) : 521 même jour que 515 (client 201,
    -- 2e et 3e commandes livrées) ; 522 même jour que 512 (client 203,
    -- commande la plus récente). Départage attendu : id décroissant.
    (521, 201, '2025-11-29', 'delivered', '2025-11-29 18:40:00'),
    (522, 203, '2026-10-10', 'shipped',   '2026-10-10 17:25:00'),
    -- 523 et 524 : le total payé de 204 (438.98) devient exactement égal à
    -- la moyenne par client (combined-03 : '>' et non '>=').
    (523, 204, '2026-03-18', 'delivered', '2026-03-18 14:05:00'),
    (524, 212, '2026-04-07', 'delivered', '2026-04-07 09:50:00');

-- unit_price = prix payé : remisé pendant une promotion (lignes (501,102),
-- (502,107), (503,105), (510,110), (513,109), (513,116), (516,116), (517,109)),
-- ou ancien prix (515,101), sinon égal au prix catalogue.
INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
    (501, 102, 1,  36.00),
    (501, 108, 2,   9.00),
    (502, 107, 1,  33.92),
    (502, 106, 2,  19.50),
    (503, 105, 1, 211.65),
    (503, 114, 1,  89.00),
    (504, 109, 1, 299.00),
    (504, 119, 2,  12.00),
    (505, 101, 1, 549.00),
    (505, 102, 1,  45.00),
    (505, 103, 2,  29.99),
    (506, 104, 1, 129.00),
    (506, 106, 1,  19.50),
    (507, 109, 1, 299.00),
    (507, 110, 2,  59.00),
    (507, 116, 1,  69.99),
    (508, 112, 1,  30.00),
    (508, 103, 1,  29.99),
    (509, 105, 1, 249.00),
    (510, 110, 1,  53.10),
    (510, 108, 3,   9.00),
    (511, 104, 1, 129.00),
    (512, 107, 2,  39.90),
    (512, 114, 1,  89.00),
    (513, 109, 1, 239.20),
    (513, 116, 2,  48.99),
    (514, 110, 1,  59.00),
    (515, 101, 1, 529.00),
    (516, 116, 1,  48.99),
    (517, 109, 1, 239.20),
    (517, 108, 1,   9.00),
    (518, 105, 1, 249.00),
    (518, 109, 1, 299.00),
    (518, 108, 1,   9.00),
    (519, 117, 1, 200.00),
    (519, 112, 1,  30.00),
    (520, 103, 1,  29.99),
    (521, 112, 1,  30.00),
    (522, 102, 1,  45.00),
    (523, 116, 2,  69.99),
    (523, 109, 1, 299.00),
    (524, 106, 1,  19.50),
    (524, 114, 1,  89.00);

-- Paiements fractionnés : commande 503 (2), 505 (3), 509 (2), 513 (2).
-- Aucun paiement pour les commandes 504, 511, 514 et 516.
-- Chaque commande payée l'est intégralement (somme des paiements = total des lignes).
INSERT INTO payments (id, order_id, amount, method, paid_at) VALUES
    (901, 501,  54.00, 'card',      '2026-01-09 09:31:00'),
    (902, 502,  72.92, 'paypal',    '2026-01-28 19:06:00'),
    (903, 503, 150.00, 'card',      '2026-02-14 08:01:00'),
    (904, 503, 150.65, 'gift_card', '2026-02-14 08:02:00'),
    (905, 505, 300.00, 'card',      '2026-03-03 18:46:00'),
    (906, 505, 300.00, 'card',      '2026-04-03 18:46:00'),
    (907, 505,  53.98, 'gift_card', '2026-05-03 18:46:00'),
    (908, 506, 148.50, 'transfer',  '2026-04-23 10:00:00'),
    (909, 507, 486.99, 'card',      '2026-05-09 21:11:00'),
    (910, 508,  59.99, 'paypal',    '2026-06-30 12:01:00'),
    (911, 509, 100.00, 'card',      '2026-07-14 10:31:00'),
    (912, 509, 149.00, 'card',      '2026-08-14 10:31:00'),
    (913, 510,  80.10, 'card',      '2026-09-01 16:17:00'),
    (914, 512, 168.80, 'paypal',    '2026-10-10 11:01:00'),
    (915, 513, 200.00, 'card',      '2026-11-24 07:31:00'),
    (916, 513, 137.18, 'gift_card', '2026-11-24 07:32:00'),
    (917, 515, 529.00, 'card',      '2025-11-29 14:01:00'),
    (918, 517, 248.20, 'card',      '2026-11-30 18:01:00'),
    (919, 518, 557.00, 'card',      '2026-05-20 15:31:00'),
    (920, 519, 230.00, 'paypal',    '2026-06-12 10:46:00'),
    (921, 520,  29.99, 'card',      '2025-02-20 17:11:00'),
    (922, 521,  30.00, 'paypal',    '2025-11-29 18:41:00'),
    (923, 522,  45.00, 'card',      '2026-10-10 17:26:00'),
    (924, 523, 438.98, 'card',      '2026-03-18 14:06:00'),
    (925, 524, 108.50, 'transfer',  '2026-04-08 10:00:00');

-- Promotions 703 et 704 se chevauchent sur le produit 105 (du 14 au 16 février) :
-- la commande 503 du 14 février correspond aux DEUX promotions.
-- Noms répétés : « Soldes d'hiver » (701, 702) et « Black Friday » (706, 707, 708).
-- Promotion 705 : aucune vente du produit pendant la période.
-- Promotion 708 : porte sur un produit jamais vendu.
INSERT INTO promotions (id, name, product_id, discount_pct, start_date, end_date, created_at) VALUES
    (701, 'Soldes d''hiver',  102, 20.00, '2026-01-07', '2026-02-03', '2025-12-10 09:00:00'),
    (702, 'Soldes d''hiver',  107, 15.00, '2026-01-07', '2026-02-03', '2025-12-10 09:00:00'),
    (703, 'Saint-Valentin',   105, 10.00, '2026-02-10', '2026-02-16', '2026-02-01 09:00:00'),
    (704, 'Spécial montre',   105, 15.00, '2026-02-14', '2026-02-28', '2026-02-05 09:00:00'),
    (705, 'Fête du vélo',     101, 12.00, '2026-06-01', '2026-06-07', '2026-05-15 09:00:00'),
    (706, 'Black Friday',     109, 20.00, '2026-11-23', '2026-11-30', '2026-11-01 09:00:00'),
    (707, 'Black Friday',     116, 30.00, '2026-11-23', '2026-11-30', '2026-11-01 09:00:00'),
    (708, 'Black Friday',     113, 25.00, '2026-11-23', '2026-11-30', '2026-11-01 09:00:00'),
    (709, 'Rentrée',          110, 10.00, '2026-08-25', '2026-09-05', '2026-08-10 09:00:00');
