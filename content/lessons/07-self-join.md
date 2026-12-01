# Auto-jointure

Une auto-jointure joint une table **avec elle-même**, sous deux alias. Elle sert quand une ligne fait référence à une autre ligne de la même table (employé et manager, rubrique et rubrique parente), ou pour former des **paires** de lignes. Cas métier : les RH veulent chaque employé avec le nom de son manager.

## Syntaxe

```sql
SELECT e.name AS employee, m.name AS manager
FROM employees e
JOIN employees m ON m.id = e.manager_id;
```

`e` joue le rôle de l'employé, `m` celui du manager : ce sont deux copies de la même table.

## Exemple

`employees`

| id | name | manager_id |
|---|---|---|
| 1 | Alice | NULL |
| 2 | Bob | 1 |
| 3 | Chloé | 1 |
| 4 | David | 2 |

| employee | manager |
|---|---|
| Bob | Alice |
| Chloé | Alice |
| David | Bob |

Alice est **perdue** : elle n'a pas de manager. Pour garder le sommet de la hiérarchie, utilise `LEFT JOIN` : Alice ressort avec `manager` à `NULL`.

## Erreurs les plus courantes

- Inverser la condition : `ON m.manager_id = e.id` donne les **subordonnés** de `e`, pas son manager.
- Paires : `ON a.dept = b.dept` associe aussi chaque ligne avec **elle-même** (Bob, Bob). `a.id <> b.id` les enlève, mais garde chaque paire **deux fois** : (Bob, Chloé) et (Chloé, Bob). `a.id < b.id` ne la garde qu'une fois.
- Enchaîner deux niveaux avec un `LEFT JOIN` puis un `JOIN` interne : le second élimine les lignes complétées par des `NULL` au premier.
