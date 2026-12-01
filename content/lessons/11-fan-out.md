# Fan-out : jointure qui multiplie les sommes

Joindre une table « parent » à une table « enfant » donne une ligne par enfant : le parent est **répété**. Si on joint **deux** tables enfants indépendantes (lignes de commande et paiements), chaque enfant de l'une est combiné avec chaque enfant de l'autre. Toute somme calculée ensuite est gonflée. Cas métier : la comptabilité veut, par commande, le montant des articles et le montant payé.

## Syntaxe

Agréger chaque table enfant **avant** de joindre :

```sql
SELECT o.id, i.items_total, p.paid_total
FROM orders o
JOIN (SELECT order_id, SUM(amount) AS items_total
      FROM items GROUP BY order_id) i ON i.order_id = o.id
JOIN (SELECT order_id, SUM(amount) AS paid_total
      FROM payments GROUP BY order_id) p ON p.order_id = o.id;
```

## Exemple

`orders` : 1, 2

`items` (order_id, amount) : (1, 30), (1, 20), (2, 50)

`payments` (order_id, amount) : (1, 25), (1, 25), (2, 50)

Jointure directe puis `SUM` :

| id | items | paid |
|---|---|---|
| 1 | 100 | 100 |
| 2 | 50 | 50 |

La commande 1 produit 2 × 2 = 4 lignes : chaque montant est compté deux fois. Avec l'agrégation préalable, on obtient bien 50 et 50. La commande 2 (un seul enfant de chaque côté) est juste, ce qui masque l'erreur.

## Erreurs les plus courantes

- `SUM(DISTINCT amount)` : fusionne aussi deux vrais paiements de même montant (ici 25 + 25 deviendrait 25).
- `COUNT(*)` après la jointure compte des combinaisons, pas des clients ou des inscrits : utilise `COUNT(DISTINCT id)`.
- Se croire protégé parce qu'une colonne utilise `DISTINCT` : les autres agrégats de la même requête restent gonflés.
- Contrôle simple : compare le nombre de lignes avant et après chaque jointure.
