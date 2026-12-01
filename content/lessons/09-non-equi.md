# Jointure non-équi

La condition d'une jointure n'est pas forcément une égalité. Avec `BETWEEN`, `<`, `>=`, on rattache une valeur à un **intervalle** : un poids à une tranche de tarif, une date à une période. Cas métier : un transporteur calcule le prix d'envoi de chaque colis selon la tranche de poids où il tombe.

## Syntaxe

```sql
SELECT p.id, r.price
FROM parcels p
JOIN rates r ON p.weight BETWEEN r.min_kg AND r.max_kg;
```

`x BETWEEN a AND b` signifie `x >= a AND x <= b` : les **deux bornes sont incluses**.

## Exemple

`rates`

| min_kg | max_kg | price |
|---|---|---|
| 0.00 | 0.99 | 5 |
| 1.00 | 4.99 | 9 |
| 5.00 | NULL | 20 |

`parcels` (id, weight) : (1, 0.50), (2, 1.00), (3, 4.99), (4, 7.00)

| id | price |
|---|---|
| 1 | 5 |
| 2 | 9 |
| 3 | 9 |

Le colis 4 est **perdu** : `7.00 <= NULL` n'est pas vrai. Une tranche sans plafond se traite avec `r.max_kg IS NULL OR p.weight <= r.max_kg` (ou un `COALESCE` vers une très grande valeur).

## Erreurs les plus courantes

- Se tromper de bornes : `p.weight > r.min_kg AND p.weight < r.max_kg` perd les colis 2 et 3, pile sur une borne. Vérifie si le barème inclut ou exclut ses bornes, puis teste une valeur de chaque borne.
- Oublier une borne : `p.weight >= r.min_kg` seul rattache un colis à **toutes** les tranches inférieures à la sienne.
- Intervalles qui se chevauchent (deux périodes de promotion actives le même jour) : une ligne peut correspondre à **plusieurs** intervalles, donc être dupliquée. Décide laquelle garder (la plus forte, la plus récente) et agrège.
