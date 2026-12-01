# INNER JOIN

L'information est répartie entre plusieurs tables : un livre ne stocke que l'identifiant de son auteur. `INNER JOIN` associe chaque ligne d'une table aux lignes de l'autre qui vérifient une condition, presque toujours « clé étrangère = clé primaire ». Cas métier : une librairie veut afficher chaque livre avec le nom de son auteur.

## Syntaxe

```sql
SELECT b.title, a.name
FROM books b
JOIN authors a ON a.id = b.author_id;
```

`JOIN` seul signifie `INNER JOIN`. Les alias courts (`b`, `a`) lèvent l'ambiguïté entre colonnes de même nom (`id`, `name`…).

## Exemple

`authors`

| id | name |
|---|---|
| 1 | Hugo |
| 2 | Sand |
| 3 | Zola |

`books`

| id | title | author_id |
|---|---|---|
| 10 | Les Misérables | 1 |
| 11 | La Mare au diable | 2 |
| 12 | Notre-Dame de Paris | 1 |
| 13 | Manuscrit anonyme | NULL |

Résultat :

| title | name |
|---|---|
| Les Misérables | Hugo |
| La Mare au diable | Sand |
| Notre-Dame de Paris | Hugo |

Lignes **perdues** : Zola (aucun livre ne pointe vers lui) et le livre 13 (`NULL = 1` n'est jamais vrai). Un `INNER JOIN` ne garde que les lignes qui ont une correspondance des deux côtés. Hugo apparaît deux fois : une fois par livre.

## Erreur la plus courante

Joindre sur la mauvaise colonne, par exemple `a.id = b.id` : la requête s'exécute sans erreur, mais associe des lignes sans rapport. Oublier la condition (`FROM books, authors`) donne le produit cartésien : 12 lignes. Vérifie que la condition relie une clé étrangère à la clé primaire qu'elle référence.

Attention aussi aux types : comparer un `timestamp` (date **et** heure) à une `date` compare à minuit ce jour-là. Pour comparer des jours, convertis d'abord : `CAST(p.paid_at AS date)`.
