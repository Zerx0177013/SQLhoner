# Jointures sur 3 tables et plus

Une relation plusieurs-à-plusieurs (un lecteur emprunte plusieurs livres, un livre est emprunté par plusieurs lecteurs) passe par une **table d'association** qui contient deux clés étrangères. Pour obtenir « qui a emprunté quoi », il faut traverser trois tables : on enchaîne les `JOIN`, chacun avec sa propre condition. Cas métier : une médiathèque veut la liste nominative des emprunts.

## Syntaxe

```sql
SELECT r.name, b.title
FROM loans l
JOIN readers r ON r.id = l.reader_id
JOIN books b   ON b.id = l.book_id;
```

Chaque `JOIN` ajoute une table et relie une de ses colonnes à une table déjà présente.

## Exemple

`readers` : (1, Ana), (2, Ben), (3, Cy)

`books` : (10, Dune), (11, Emma)

`loans`

| reader_id | book_id |
|---|---|
| 1 | 10 |
| 1 | 11 |
| 2 | 10 |

Résultat :

| name | title |
|---|---|
| Ana | Dune |
| Ana | Emma |
| Ben | Dune |

Le nombre de lignes est celui de `loans` : une ligne par emprunt. Cy (aucun emprunt) est **perdu**, comme avec tout `INNER JOIN`.

## Erreur la plus courante

Relier une table avec la mauvaise clé : `b.id = l.reader_id` s'exécute sans erreur mais renvoie n'importe quoi. Autre piège : identifier une personne par son **nom** au lieu de son `id`. Deux lecteurs « Ana Martin » sont deux personnes ; une jointure ou un regroupement sur le nom mélange leurs lignes et les multiplie. Joins toujours sur les clés.

Enfin, chaque jointure peut multiplier les lignes : pour compter des lecteurs distincts à travers leurs emprunts, utilise `COUNT(DISTINCT r.id)` plutôt que `COUNT(*)`.
