# LATERAL et top-N par groupe

Une sous-requête placée dans le `FROM` ne voit normalement pas les autres tables de la requête. Avec `LATERAL`, elle est **réévaluée pour chaque ligne** de la table de gauche et peut utiliser ses colonnes. C'est l'outil naturel du **top-N par groupe** : les 3 dernières commandes de chaque client, le produit le plus cher de chaque catégorie. Cas métier : afficher la dernière commande sur la fiche de chaque client.

## Syntaxe

```sql
SELECT c.id, o.id AS order_id
FROM customers c
CROSS JOIN LATERAL (
  SELECT id
  FROM orders
  WHERE customer_id = c.id       -- référence à la ligne courante de c
  ORDER BY order_date DESC, id DESC
  LIMIT 1
) o;
```

`LEFT JOIN LATERAL (…) o ON true` garde aussi les lignes pour lesquelles la sous-requête ne renvoie rien.

## Exemple

`customers` (id) : 1, 2, 3

`orders` (id, customer_id, order_date) : (10, 1, 05/01), (11, 1, 20/03), (12, 2, 14/02)

| id | order_id |
|---|---|
| 1 | 11 |
| 2 | 12 |

Le client 3 est **perdu** : sa sous-requête est vide, et `CROSS JOIN LATERAL` se comporte comme un `INNER JOIN`. Avec `LEFT JOIN LATERAL … ON true`, il apparaît avec `order_id` NULL.

## Erreurs les plus courantes

- Un `LIMIT` **hors** de la sous-requête limite le résultat entier, pas chaque groupe.
- Un tri sans départage (`ORDER BY order_date` seul) : en cas d'égalité, la ligne choisie est arbitraire. Ajoute toujours une clé unique en dernier critère.
- `ORDER BY grade DESC` place les **NULL en premier** dans PostgreSQL : le « meilleur » devient une valeur manquante. Écris `DESC NULLS LAST` ou filtre les NULL.
- Filtrer **après** le `LIMIT` (dans le `WHERE` extérieur) au lieu de **dans** la sous-requête : il reste alors moins de N lignes.
