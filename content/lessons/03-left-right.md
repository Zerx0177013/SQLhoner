# LEFT / RIGHT JOIN

Un `INNER JOIN` perd les lignes sans correspondance. Quand on veut **toutes** les lignes d'une table, même celles qui n'ont rien en face, on utilise une jointure externe. `LEFT JOIN` garde toutes les lignes de la table de gauche et complète par des `NULL` quand il n'y a pas de correspondance. Cas métier : la librairie veut tous ses auteurs, y compris ceux qui n'ont encore publié aucun livre, avec leur nombre de livres.

## Syntaxe

```sql
SELECT a.name, b.title
FROM authors a
LEFT JOIN books b ON b.author_id = a.id;
```

`A RIGHT JOIN B` garde toutes les lignes de `B` : c'est `B LEFT JOIN A`.

## Exemple

`authors` : (1, Hugo), (2, Sand), (3, Zola)

`books` : (10, Les Misérables, 1), (11, La Mare au diable, 2), (12, Notre-Dame de Paris, 1)

| name | title |
|---|---|
| Hugo | Les Misérables |
| Hugo | Notre-Dame de Paris |
| Sand | La Mare au diable |
| Zola | NULL |

Zola est **gardé**, avec `NULL` à la place du titre. Aucune ligne de `authors` n'est perdue.

## Erreurs les plus courantes

- Compter avec `COUNT(*)` : la ligne de Zola complétée par des `NULL` compte pour 1. `COUNT(b.id)` ignore les `NULL` et donne 0.
- Annuler le `LEFT JOIN` sans le voir : un filtre `WHERE` sur une colonne de la table de droite, ou un `JOIN` interne ajouté après, élimine les lignes complétées par des `NULL`. La jointure redevient interne.

## Agréger avant de joindre

Quand le calcul fait intervenir plusieurs tables (quantités vendues hors commandes annulées, par exemple), calcule-le d'abord dans une sous-requête, puis attache-la avec `LEFT JOIN` ; `COALESCE(x.total, 0)` remplace le `NULL` des lignes sans correspondance par 0.
