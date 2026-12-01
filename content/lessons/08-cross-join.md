# CROSS JOIN

`CROSS JOIN` associe **chaque** ligne de A à **chaque** ligne de B, sans condition : c'est le produit cartésien, avec |A| × |B| lignes. Il sert à générer une grille de combinaisons, qu'on compare ensuite à ce qui existe vraiment. Cas métier : une boutique de vêtements veut, pour chaque taille et chaque couleur, le stock disponible, **y compris les cases à 0**.

## Syntaxe

```sql
SELECT s.label, c.label
FROM sizes s
CROSS JOIN colors c;
```

Une série générée peut servir de table : `CROSS JOIN generate_series(1, 12) AS m(month)` produit les mois 1 à 12.

## Exemple

`sizes` : S, M, L — `colors` : rouge, bleu — `stock` (size, color, qty) : (S, rouge, 4), (L, bleu, 2)

```sql
SELECT s.label AS size, c.label AS color, COALESCE(st.qty, 0) AS qty
FROM sizes s
CROSS JOIN colors c
LEFT JOIN stock st ON st.size = s.label AND st.color = c.label;
```

| size | color | qty |
|---|---|---|
| S | rouge | 4 |
| S | bleu | 0 |
| M | rouge | 0 |
| M | bleu | 0 |
| L | rouge | 0 |
| L | bleu | 2 |

La grille a 3 × 2 = 6 cases. Le `LEFT JOIN` garde les 4 cases vides : un `JOIN` interne vers `stock` ne garderait que 2 lignes.

## Erreur la plus courante : le produit cartésien accidentel

```sql
SELECT r.name, l.book_title
FROM readers r, loans l
WHERE r.city = 'Lyon';
```

La virgule dans `FROM` est un `CROSS JOIN`. Sans la condition `l.reader_id = r.id`, chaque lecteur lyonnais reçoit **tous** les emprunts. Aucune erreur n'est signalée, mais une somme sur ce résultat est multipliée par le nombre de lecteurs. Écris une jointure par ligne, avec son `ON` : un oubli saute aux yeux.
