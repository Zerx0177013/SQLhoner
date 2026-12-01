# Condition dans `ON` ou dans `WHERE`

Avec un `INNER JOIN`, mettre un filtre dans le `ON` ou dans le `WHERE` donne le même résultat. Avec un `LEFT JOIN`, **non**. Le `ON` choisit quelles lignes de droite rattacher ; le `WHERE` filtre le résultat **après** la jointure, lignes complétées par NULL comprises. Cas métier : lister **tous** les clients avec leurs commandes livrées, y compris ceux qui n'en ont aucune.

## Syntaxe

```sql
SELECT c.name, o.id
FROM customers c
LEFT JOIN orders o
       ON o.customer_id = c.id
      AND o.status = 'delivered'   -- filtre sur la table de droite
WHERE c.city = 'Lyon';             -- filtre sur la table de gauche
```

## Exemple

`customers` (id, name) : (1, Ana), (2, Bob), (3, Chloé)

`orders` (id, customer_id, status) : (10, 1, delivered), (11, 1, pending), (12, 2, pending)

Condition dans le `ON` :

| name | id |
|---|---|
| Ana | 10 |
| Bob | NULL |
| Chloé | NULL |

Tous les clients sont gardés. Bob n'a qu'une commande en attente : il apparaît avec NULL.

Même condition dans le `WHERE` : il ne reste que `(Ana, 10)`. Bob et Chloé sont **perdus**, car `NULL = 'delivered'` et `'pending' = 'delivered'` ne sont pas vrais.

## Erreurs les plus courantes

- Filtrer la table de **droite** dans le `WHERE` : le LEFT JOIN redevient un INNER JOIN. Rattraper avec `OR o.id IS NULL` ne suffit pas : Bob, qui a une commande non livrée, reste perdu.
- Filtrer la table de **gauche** dans le `ON` : `ON … AND c.city = 'Lyon'` ne retire aucun client, il les garde tous avec des NULL. Le filtre sur la table conservée va dans le `WHERE`.
- Compter avec `COUNT(*)` : la ligne complétée par NULL compte 1. Compte une colonne de la table de droite.
