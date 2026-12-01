# `USING` et `NATURAL JOIN`

Quand la colonne de jointure porte **le même nom** dans les deux tables, `USING (col)` remplace `ON a.col = b.col` et fusionne les deux colonnes en une seule, qu'on écrit sans préfixe. `NATURAL JOIN` va plus loin : il joint sur **toutes** les colonnes de même nom, sans les nommer. Cas métier : rattacher chaque examen aux inscriptions du même cours et de la même année, `USING (course_id, year)`.

## Syntaxe

```sql
SELECT course_id, year, x.name, e.student_id
FROM exams x
JOIN enrollments e USING (course_id, year);

SELECT * FROM exams NATURAL JOIN enrollments;  -- à éviter
```

## Exemple

`teachers` (id, name, department_id) : (1, Durand, 10), (2, Martin, 20), (3, Petit, 20)

`courses` (id, title, department_id) : (1, SQL, 10), (2, Réseaux, 20), (3, Algèbre, 30)

`teachers t JOIN courses c USING (department_id)` :

| department_id | name | title |
|---|---|---|
| 10 | Durand | SQL |
| 20 | Martin | Réseaux |
| 20 | Petit | Réseaux |

Algèbre (département 30) est perdu : aucun enseignant ne lui correspond.

`teachers NATURAL JOIN courses` joint sur `department_id` **et** `id` : Petit (id 3) est perdu, car le cours n° 3 n'est pas dans son département. Le résultat a l'air correct, mais il est faux.

## Erreurs les plus courantes

- `NATURAL JOIN` entre des tables qui ont toutes `id`, `name` ou `created_at` : la jointure compare ces colonnes sans rapport. Résultat vide, ou pire, plausible et faux.
- Utiliser `NATURAL JOIN` (ou `USING (id)`) quand la clé étrangère n'a pas le même nom (`payments.order_id` → `orders.id`) : il faut un `ON`.
- Après un `NATURAL JOIN` en chaîne, la table de droite est comparée à **toutes** les colonnes déjà jointes à gauche.
