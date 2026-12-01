# Jointures combinées : CTE, sous-requêtes, fenêtres

Les vraies questions métier enchaînent plusieurs étapes : agréger, puis comparer à une moyenne, puis classer. Une **CTE** (`WITH`) nomme chaque étape ; une **fonction de fenêtre** (`OVER`) calcule un rang ou une valeur précédente sans écraser les lignes comme le ferait `GROUP BY`. Cas métier : la scolarité veut classer les étudiants de chaque filière selon leurs crédits validés.

## Syntaxe

```sql
WITH totals AS (
  SELECT s.id, s.department_id, SUM(c.credits) AS credits
  FROM students s
  JOIN enrollments e ON e.student_id = s.id
  JOIN courses c ON c.id = e.course_id
  GROUP BY s.id, s.department_id
)
SELECT id, credits,
       RANK() OVER (PARTITION BY department_id ORDER BY credits DESC) AS rk
FROM totals;
```

## Exemple

`totals` (id, department_id, credits) : (1, 10, 12), (2, 10, 12), (3, 10, 6), (4, 20, 9)

| id | credits | rk |
|---|---|---|
| 1 | 12 | 1 |
| 2 | 12 | 1 |
| 3 | 6 | 3 |
| 4 | 9 | 1 |

Toutes les lignes sont **gardées** ; le rang repart à 1 dans chaque partition. `RANK` laisse un trou après un ex-æquo (3), `DENSE_RANK` non (2), `ROW_NUMBER` départage arbitrairement si le tri n'est pas total.

Autres outils utiles : `LAG(x) OVER (PARTITION BY … ORDER BY …)` pour la valeur précédente, `WITH RECURSIVE` pour parcourir une hiérarchie.

## Erreurs les plus courantes

- Oublier une colonne dans `PARTITION BY` : `LAG` va chercher la valeur précédente dans un autre groupe.
- Agréger après une jointure multiple (fan-out) au lieu d'agréger chaque table dans sa propre CTE, puis de joindre.
- Un `JOIN` interne dans la CTE fait disparaître les lignes à 0 : utilise `LEFT JOIN` et `COALESCE` si elles doivent rester.
- Filtrer sur une fenêtre dans le `WHERE` est interdit : passe par une CTE.
