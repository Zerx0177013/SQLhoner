# Semi-jointure

Une semi-jointure répond à « quelles lignes de A ont **au moins une** correspondance dans B ? », sans recopier les lignes de B. Chaque ligne de A sort **une seule fois**, qu'elle ait 1 ou 10 correspondances. Cas métier : l'éditeur veut la liste des auteurs qui ont publié au moins un livre, pour leur envoyer leur relevé annuel.

## Syntaxe : deux formes correctes

```sql
-- 1. EXISTS (sous-requête corrélée)
SELECT a.name
FROM authors a
WHERE EXISTS (SELECT 1 FROM books b WHERE b.author_id = a.id);

-- 2. IN (liste de valeurs)
SELECT a.name
FROM authors a
WHERE a.id IN (SELECT b.author_id FROM books b);
```

`IN` ne craint pas les `NULL` de la sous-requête (c'est `NOT IN` qui est dangereux).

## Exemple

`authors` : (1, Hugo), (2, Sand), (3, Zola)

`books`

| id | title | author_id |
|---|---|---|
| 10 | Les Misérables | 1 |
| 11 | Notre-Dame de Paris | 1 |
| 12 | La Mare au diable | 2 |

Les deux formes renvoient **Hugo** et **Sand**, une fois chacun. Zola, sans livre, est écarté.

Avec `JOIN books b ON b.author_id = a.id`, on obtient **Hugo, Hugo, Sand** : une ligne par livre, pas par auteur.

## Erreur la plus courante : `JOIN` puis `DISTINCT`

`SELECT DISTINCT a.name … JOIN books …` donne la bonne liste et rassure. Mais dès qu'on agrège, la duplication réapparaît :

```sql
SELECT SUM(a.royalties)
FROM authors a
JOIN books b ON b.author_id = a.id;
```

compte deux fois les droits d'auteur de Hugo, car sa ligne est dupliquée **avant** le `SUM`. `DISTINCT` ne s'applique qu'aux lignes finales, il ne répare pas un agrégat. Quand B ne sert qu'à **tester une existence**, mets-le dans un `EXISTS` ou un `IN` : la table A n'est jamais multipliée.
