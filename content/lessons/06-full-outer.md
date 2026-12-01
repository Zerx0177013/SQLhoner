# FULL OUTER JOIN

`LEFT JOIN` garde toutes les lignes de gauche, `RIGHT JOIN` toutes celles de droite. `FULL JOIN` (ou `FULL OUTER JOIN`) garde **les deux** : les lignes qui se correspondent sont réunies, et les orphelins de chaque côté sont complétés par des `NULL`. Cas métier : la bibliothèque repère les auteurs sans livre **et** les livres sans auteur connu.

## Syntaxe

```sql
SELECT a.name, b.title
FROM authors a
FULL JOIN books b ON b.author_id = a.id;
```

Pour fusionner les clés des deux côtés, `COALESCE(a.id, b.author_id)` prend la première valeur non `NULL`.

## Exemple

`authors` : (1, Hugo), (2, Sand), (3, Zola)

`books` : (10, Les Misérables, 1), (11, La Mare au diable, 2), (13, Manuscrit anonyme, NULL)

| name | title |
|---|---|
| Hugo | Les Misérables |
| Sand | La Mare au diable |
| Zola | NULL |
| NULL | Manuscrit anonyme |

Aucune ligne n'est perdue : Zola (orphelin de gauche) et le manuscrit (orphelin de droite) sont **tous les deux gardés**. Un `LEFT JOIN` perdrait le manuscrit, un `RIGHT JOIN` perdrait Zola.

## Erreurs les plus courantes

- Filtrer une des deux tables dans le `WHERE` : `WHERE b.title LIKE 'L%'` élimine la ligne de Zola (`NULL` n'est pas comparable) ; `WHERE a.name <> 'Hugo'` élimine celle du manuscrit. Le `FULL JOIN` redevient une jointure partielle. Filtre la table **avant** la jointure, dans une sous-requête.
- Mettre ce filtre dans le `ON` ne suffit pas : avec `FULL JOIN`, une ligne qui ne satisfait pas le `ON` n'est pas supprimée, elle ressort comme orpheline.
- Afficher la clé d'un seul côté (`a.id`) : elle vaut `NULL` sur les orphelins de droite. Utilise `COALESCE`.
- Pour comparer deux comptages (enseignants et étudiants par département), agrège chaque table dans sa sous-requête, puis rapproche les deux résultats par `FULL JOIN`.
