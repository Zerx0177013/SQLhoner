# Anti-jointure

Une anti-jointure répond à « quelles lignes de A n'ont **aucune** correspondance dans B ? » : clients sans commande, auteurs sans livre. Cas métier : l'éditeur veut relancer les auteurs qui n'ont rien publié.

## Syntaxe : deux formes correctes

```sql
-- 1. LEFT JOIN puis garder les lignes sans correspondance
SELECT a.name
FROM authors a
LEFT JOIN books b ON b.author_id = a.id
WHERE b.id IS NULL;

-- 2. NOT EXISTS
SELECT a.name
FROM authors a
WHERE NOT EXISTS (SELECT 1 FROM books b WHERE b.author_id = a.id);
```

Pour la forme 1, teste une colonne de B qui n'est jamais `NULL` quand la ligne existe (sa clé primaire). Une condition supplémentaire sur B (« aucun livre **en 2026** ») va dans la sous-requête `NOT EXISTS` ou dans le `ON`, jamais dans le `WHERE`.

## Exemple

`authors` : (1, Hugo), (2, Sand), (3, Zola)

`books`

| id | title | author_id |
|---|---|---|
| 10 | Les Misérables | 1 |
| 11 | La Mare au diable | 2 |
| 13 | Manuscrit anonyme | NULL |

Les deux formes renvoient **Zola** seul : Hugo et Sand ont un livre, ils sont écartés.

## Erreur la plus courante : `NOT IN` et `NULL`

```sql
SELECT a.name FROM authors a
WHERE a.id NOT IN (SELECT author_id FROM books);
```

renvoie **0 ligne**. La sous-requête contient `NULL` (livre 13). Pour Zola, `3 NOT IN (1, 2, NULL)` vaut `3 <> 1 AND 3 <> 2 AND 3 <> NULL`, et `3 <> NULL` est inconnu : la condition n'est jamais vraie. Dès qu'une colonne peut être `NULL`, préfère `NOT EXISTS` ou `LEFT JOIN … IS NULL`.

Autre erreur : `JOIN books b ON b.author_id <> a.id` cherche « au moins un livre d'un autre auteur », pas « sans livre ».
