# Schéma `shop`

Une boutique en ligne : catégories, produits, clients, commandes, lignes de
commande, paiements, promotions datées, paliers de fidélité et gammes de prix.

- `schema.sql` : `DROP TABLE IF EXISTS` puis `CREATE TABLE` (rejouable).
- `seed.sql` : données visibles (bouton **Run**).
- `seed_hidden.sql` : données cachées (bouton **Submit**). Identifiants dans
  d'autres plages (catégories 31-39, produits 101-119, clients 201-215,
  commandes 501-524, paiements 901-925, promotions 701-709, gammes 11-14,
  paliers 21-24), autres noms, plus de lignes, mêmes cas limites.

Charger `schema.sql` puis **un seul** des deux fichiers de données.
Période des données : essentiellement 2026, plus une commande fin 2025 (et,
dans le jeu caché, une commande au premier trimestre 2025).

## Tables

| Table | Clé | Colonnes | Remarques |
|---|---|---|---|
| `categories` | `id` | `name`, `parent_id` → categories (NULL = racine), `created_at` | arbre à 3 niveaux |
| `products` | `id` | `name`, `category_id` → categories (NULL possible), `price` (prix catalogue actuel), `created_at` | |
| `price_bands` | `id` | `name`, `min_price`, `max_price` | intervalles **bornes incluses**, sans trou ni chevauchement |
| `loyalty_tiers` | `id` | `name`, `min_points`, `max_points` | bornes incluses ; **le palier Platine a `max_points` NULL** (sans plafond) |
| `customers` | `id` | `first_name`, `last_name`, `email` (unique), `city`, `loyalty_points`, `referred_by` → customers (parrain, NULL possible), `created_at` | homonymes, hiérarchie interne |
| `orders` | `id` | `customer_id` → customers (NOT NULL), `order_date`, `status` (`pending`, `shipped`, `delivered`, `cancelled`), `created_at` | |
| `order_items` | (`order_id`, `product_id`) | `quantity`, `unit_price` (prix réellement payé) | association plusieurs-à-plusieurs orders ↔ products |
| `payments` | `id` | `order_id` → orders, `amount`, `method` (`card`, `paypal`, `gift_card`, `transfer`), `paid_at` | 0 à 3 paiements par commande |
| `promotions` | `id` | `name`, `product_id` → products, `discount_pct`, `start_date`, `end_date` (inclus), `created_at` | peuvent se chevaucher ; noms répétés |

Volumes (ordre du tableau) : visible 8 / 12 / 3 / 4 / 10 / 12 / 20 / 13 / 8 ;
caché 9 / 19 / 4 / 4 / 15 / 24 / 43 / 25 / 9. `order_items` dépasse 15 lignes
car c'est la table d'association.

Invariants vérifiés : pour chaque commande payée, la somme des `payments.amount`
est égale à la somme des `quantity * unit_price` de ses lignes. Les commandes
annulées ou en attente n'ont aucun paiement. `unit_price` est remisé exactement
quand une promotion du produit couvre la date de commande (la plus forte remise
s'applique en cas de chevauchement), sauf la commande 2025 du jeu caché (515)
vendue à un ancien prix. Le jeu caché a toujours 4 commandes sans paiement
(504, 516 annulées ; 511, 514 en attente).

## Cas limites présents

Les identifiants sont donnés sous la forme *visible* / *caché*.

### Lignes sans correspondance (LEFT / RIGHT / FULL, anti-jointure)

| Cas | Visible | Caché |
|---|---|---|
| Client sans commande | 6, 7, 10 | 207, 209, 211, 213 |
| Produit jamais vendu | 10, 11 | 111, 113, 115, 118 |
| Produit vendu seulement dans une commande annulée | — | 119 (commande 504, février 2026) |
| Catégorie sans produit direct | 1 (a des sous-catégories), 6 | 35 (a des sous-catégories), 37 (idem), 38 |
| Commande sans paiement | 4 (annulée), 9, 10 (en attente) | 504, 516 (annulées), 511, 514 (en attente) |
| Promotion sans aucune vente pendant sa période | 3, 8 (8 porte sur un produit jamais vendu) | 705, 708 (708 porte sur un produit jamais vendu) |
| Client qui n'a parrainé personne | 6 clients | 9 clients |

`categories FULL JOIN products ON p.category_id = c.id` : 2 produits sans
catégorie et 2 catégories sans produit (visible) / 3 et 3 (caché).
Gamme de prix sans aucun produit : aucune (visible) / 14 « Luxe »,
10000.00-99999.99 (caché) : un INNER JOIN avec `products` la perd.

### Clés étrangères NULL (et piège `NOT IN` + NULL)

| Colonne | Visible | Caché |
|---|---|---|
| `products.category_id` | 9 (vendu), 10 (jamais vendu) | 106, 114 (vendus), 113 (jamais vendu) |
| `customers.referred_by` | 1, 3, 5, 7, 9 | 201, 203, 206, 208, 209, 211, 214, 215 |
| `categories.parent_id` (racines) | 1, 4, 7 | 31, 35, 38 |
| `loyalty_tiers.max_points` (pas une FK) | palier 4 | palier 24 |

Contrôles :
- `SELECT count(*) FROM categories WHERE id NOT IN (SELECT category_id FROM products)`
  → **0**, alors que `NOT EXISTS` donne 2 (visible) / 3 (caché).
- `SELECT count(*) FROM customers WHERE id NOT IN (SELECT referred_by FROM customers)`
  → **0**, alors que `NOT EXISTS` donne 6 / 9.

### Plusieurs-à-plusieurs et fan-out

- `order_items` relie `orders` et `products`.
- Commandes à **plusieurs lignes et plusieurs paiements** : 3 (3 lignes × 2
  paiements), 5 (2 × 2), 8 (2 × 3) / 503 (2 × 2), 505 (3 × 3), 513 (2 × 2).
- Jeu caché : la commande 518 contient **deux** produits à plus de 200 €
  (105 et 109) ; une jointure `JOIN products p ON … AND p.price > 200` utilisée
  comme filtre « commande contenant un produit cher » duplique ses lignes.
- Jeu caché : 208 et 215 (Strasbourg) ont tous les deux 3000 points et une
  commande livrée ; `SUM(DISTINCT loyalty_points)` ne compte qu'une fois 3000.
- Chiffre d'affaires 2026, mesuré (avant l'ajout des commandes 518 et 519 au
  jeu caché, qui ajoutent 787.00 aux lignes et aux paiements, et des
  commandes 522, 523 et 524, qui ajoutent 45.00, 438.98 et 108.50) :

  | | Visible | Caché |
  |---|---|---|
  | Somme des lignes (hors annulées), correcte | 3887.13 | 3048.31 |
  | Même somme après `JOIN payments` (fan-out) | 8436.80 | 5055.10 |
  | Somme des paiements, correcte | 3803.50 | 2860.31 |
  | Même somme après `JOIN order_items` (fan-out) | 8830.90 | 6612.59 |

### Hiérarchies (auto-jointure, CTE récursive)

- `categories.parent_id` : Électronique > Informatique > Ordinateurs portables
  (3 niveaux) / Jeux > Jeux vidéo > Consoles et Sport > Vélo > Accessoires vélo.
- `customers.referred_by` : 1 ← 2 ← 4 (3 niveaux) / 201 ← 202 ← 204 ← 205 (4 niveaux).

### Intervalles (jointure non-équi)

- `promotions` : `o.order_date BETWEEN pr.start_date AND pr.end_date` et
  `pr.product_id = oi.product_id`. **Chevauchement** : la ligne (2, 4) tombe
  dans les promotions 6 et 7 / la ligne (503, 105) dans 703 et 704, donc une
  jointure naïve duplique ces lignes de commande.
- `price_bands` : prix aux bornes dans le jeu caché (29.99, 30.00 et
  200.00 pour le produit 117). Répartition : 3 / 7 / 2 produits (visible),
  5 / 10 / 4 / 0 (caché, la gamme 14 « Luxe » est vide).
- Seuils exacts dans le jeu caché : produit 117 à **200.00** (commande 519,
  seul produit cher de la commande : `> 200` vs `>= 200`) et produit 118 à
  **100.00** dans la catégorie 34 (`< 100` vs `<= 100`).
- Premier trimestre (jeu caché) : commande annulée 504 (février 2026) avec le
  produit 119 à 12.00, qui n'est vendu nulle part ailleurs ; commande 520
  (février **2025**, livrée) avec le produit 103 à 29.99 : un filtre sur le mois
  sans l'année la compte à tort.
- `loyalty_tiers` : `points BETWEEN min_points AND max_points` perd les
  clients du palier sans plafond : 9 clients sur 10 classés (visible, client 5
  perdu), 13 sur 15 (caché, clients 203 et 210 perdus). Points aux bornes dans
  le jeu caché : 499, 500, 1999, 5000 ; le client 203 a 12400 points (au-delà
  de 9999 : `COALESCE(max_points, 9999)` le perd).
- Dates de commande, de paiement (`paid_at`, parfois un mois après pour les
  paiements fractionnés) et de création des clients et des produits.

### Ex-æquo pour les top-N (`13-lateral`, jeu caché uniquement)

Réponses fautives correspondantes dans `tests/answers/lot3-cas-limites.ts`.

| Cas | Données cachées | Départage attendu |
|---|---|---|
| Deux commandes d'un client à sa **date la plus récente** | client 203 : 512 et 522 (shipped), le 2026-10-10 | `id` décroissant → 522 (`lateral-01`) |
| 2e et 3e commandes livrées **le même jour** | client 201 : 501 (2026-01-09), puis 515 (529.00) et 521 (30.00) le 2025-11-29 | `id` décroissant → 501 + 521 = 84.00 (`lateral-04`) |
| Deux produits **au même prix maximal** dans une catégorie | catégorie 36 : 107 et 111 (jamais vendu) à 39.90 ; 107 est inséré **après** 111, donc sans départage le top-1 renvoie 111 | plus petit `id` → 107 (`lateral-03`) |

### Total égal à la moyenne (`combined-03`, jeu caché uniquement)

Le client 204 (commande 523) a payé **438.98**, exactement le total payé moyen
par client (11 clients payeurs ; la commande 524 du client 212 sert à caler la
moyenne). `>=` au lieu de `>` le garde à tort.

### Homonymes

- Clients : deux « Julie Bernard » (1 Lyon, 3 Lille) / deux « Nicolas Robert »
  (201 Toulouse, 203 Paris) et deux « Marie Laurent » (202 Lyon, 214 Bordeaux).
- Promotions : deux « Black Friday » (4, 5) / trois « Black Friday » (706, 707,
  708) et deux « Soldes d'hiver » (701, 702).
- Gammes et paliers : mêmes `name` dans les deux jeux, mais `id` différents.

### Colonnes de même nom (danger de `NATURAL JOIN`)

- `id` : toutes les tables sauf `order_items`.
- `name` : categories, products, price_bands, loyalty_tiers, promotions.
- `created_at` : categories, products, customers, orders, promotions.
- Résultats mesurés :
  - `orders NATURAL JOIN customers`, `products NATURAL JOIN categories`,
    `products NATURAL JOIN price_bands` → 0 ligne.
  - `orders NATURAL JOIN payments` → jointure sur `id` seulement
    (`orders.id = payments.id`, sans rapport avec `order_id`) : 12 lignes
    plausibles mais fausses (visible ; la bonne jointure en donne 13), 0 ligne
    dans le jeu caché (plages d'id disjointes).
