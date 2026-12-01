const P = 'pass' as const, F = 'fail' as const;
export default {
  'semi-join-01': [
    { label: 'IN', expect: P, sql: `SELECT id AS customer_id, first_name, last_name FROM customers WHERE id IN (SELECT customer_id FROM orders WHERE status = 'delivered') ORDER BY id` },
    { label: 'JOIN + DISTINCT', expect: P, sql: `SELECT DISTINCT c.id AS customer_id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.status = 'delivered' ORDER BY customer_id` },
    { label: 'JOIN + GROUP BY', expect: P, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name FROM customers c JOIN orders o ON o.customer_id = c.id AND o.status = 'delivered' GROUP BY c.id ORDER BY 1` },
  ],
  'semi-join-02': [
    { label: 'EXISTS', expect: P, sql: `SELECT t.id AS teacher_id, t.first_name, t.last_name FROM teachers t WHERE EXISTS (SELECT 1 FROM courses c JOIN enrollments e ON e.course_id = c.id WHERE c.teacher_id = t.id AND e.year = 2026) ORDER BY t.id` },
    { label: 'JOIN + DISTINCT', expect: P, sql: `SELECT DISTINCT t.id AS teacher_id, t.first_name, t.last_name FROM teachers t JOIN courses c ON c.teacher_id = t.id JOIN enrollments e ON e.course_id = c.id WHERE e.year = 2026 ORDER BY teacher_id` },
    { label: 'IN imbriqués', expect: P, sql: `SELECT id AS teacher_id, first_name, last_name FROM teachers WHERE id IN (SELECT teacher_id FROM courses WHERE id IN (SELECT course_id FROM enrollments WHERE year = 2026)) ORDER BY id` },
  ],
  'semi-join-03': [
    { label: 'IN + COUNT(c.id)', expect: P, sql: `SELECT city, COUNT(id) AS nb_customers, SUM(loyalty_points) AS total_points FROM customers WHERE id IN (SELECT customer_id FROM orders WHERE status = 'delivered') GROUP BY city ORDER BY city` },
    { label: 'sous-requête DISTINCT puis GROUP BY', expect: P, sql: `SELECT city, COUNT(*) AS nb_customers, SUM(loyalty_points) AS total_points FROM (SELECT DISTINCT c.id, c.city, c.loyalty_points FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.status = 'delivered') x GROUP BY city ORDER BY city` },
    { label: 'JOIN + SUM(DISTINCT) (faux : homonymes de points)', expect: F, sql: `SELECT c.city, COUNT(DISTINCT c.id) AS nb_customers, SUM(DISTINCT c.loyalty_points) AS total_points FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.status = 'delivered' GROUP BY c.city ORDER BY c.city` },
  ],
  'semi-join-04': [
    { label: 'IN sur order_id', expect: P, sql: `SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_amount FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND o.id IN (SELECT x.order_id FROM order_items x JOIN products p ON p.id = x.product_id WHERE p.price > 200) GROUP BY o.customer_id ORDER BY 1` },
    { label: 'CTE commandes chères', expect: P, sql: `WITH big AS (SELECT DISTINCT x.order_id FROM order_items x JOIN products p ON p.id = x.product_id WHERE p.price > 200) SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_amount FROM orders o JOIN big b ON b.order_id = o.id JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY o.customer_id ORDER BY o.customer_id` },
    { label: 'HAVING bool_or', expect: P, sql: `SELECT customer_id, SUM(amt) AS total_amount FROM (SELECT o.id, o.customer_id, SUM(oi.quantity * oi.unit_price) AS amt FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN products p ON p.id = oi.product_id WHERE o.status <> 'cancelled' GROUP BY o.id, o.customer_id HAVING MAX(p.price) > 200) t GROUP BY customer_id ORDER BY customer_id` },
    { label: 'JOIN sans DISTINCT sur commandes chères (fan-out si 2 produits chers)', expect: F, sql: `SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_amount FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN order_items x ON x.order_id = o.id JOIN products p ON p.id = x.product_id AND p.price > 200 WHERE o.status <> 'cancelled' GROUP BY o.customer_id ORDER BY o.customer_id` },
  ],
  'full-outer-01': [
    { label: 'FULL OUTER JOIN inversé', expect: P, sql: `SELECT c.name AS category_name, p.name AS product_name FROM products p FULL OUTER JOIN categories c ON c.id = p.category_id` },
    { label: 'UNION de deux LEFT JOIN', expect: P, sql: `SELECT c.name AS category_name, p.name AS product_name FROM categories c LEFT JOIN products p ON p.category_id = c.id UNION SELECT c.name, p.name FROM products p LEFT JOIN categories c ON c.id = p.category_id` },
    { label: 'LEFT JOIN UNION ALL anti-join', expect: P, sql: `SELECT c.name AS category_name, p.name AS product_name FROM categories c LEFT JOIN products p ON p.category_id = c.id UNION ALL SELECT NULL, p.name FROM products p WHERE p.category_id IS NULL` },
  ],
  'full-outer-02': [
    { label: 'UNION de deux LEFT JOIN', expect: P, sql: `SELECT t.id AS teacher_id, c.code AS course_code FROM teachers t LEFT JOIN courses c ON c.teacher_id = t.id UNION SELECT c.teacher_id, c.code FROM courses c LEFT JOIN teachers t ON t.id = c.teacher_id` },
    { label: 'FULL OUTER JOIN depuis courses', expect: P, sql: `SELECT t.id AS teacher_id, c.code AS course_code FROM courses c FULL OUTER JOIN teachers t ON t.id = c.teacher_id` },
    { label: 'UNION ALL : cours + enseignants sans cours', expect: P, sql: `SELECT teacher_id, code AS course_code FROM courses UNION ALL SELECT t.id, NULL FROM teachers t WHERE NOT EXISTS (SELECT 1 FROM courses c WHERE c.teacher_id = t.id)` },
  ],
  'full-outer-03': [
    { label: 'USING + COALESCE implicite', expect: P, sql: `SELECT department_id, COALESCE(t.nb, 0) AS nb_teachers, COALESCE(s.nb, 0) AS nb_students FROM (SELECT department_id, COUNT(*) nb FROM teachers WHERE department_id IS NOT NULL GROUP BY 1) t FULL JOIN (SELECT department_id, COUNT(*) nb FROM students WHERE department_id IS NOT NULL GROUP BY 1) s USING (department_id) ORDER BY 1` },
    { label: 'departments + LEFT JOIN + HAVING', expect: P, sql: `SELECT d.id AS department_id, (SELECT COUNT(*) FROM teachers t WHERE t.department_id = d.id) AS nb_teachers, (SELECT COUNT(*) FROM students s WHERE s.department_id = d.id) AS nb_students FROM departments d WHERE EXISTS (SELECT 1 FROM teachers t WHERE t.department_id = d.id) OR EXISTS (SELECT 1 FROM students s WHERE s.department_id = d.id) ORDER BY d.id` },
    { label: 'UNION ALL + GROUP BY', expect: P, sql: `SELECT department_id, SUM(t) AS nb_teachers, SUM(s) AS nb_students FROM (SELECT department_id, 1 t, 0 s FROM teachers UNION ALL SELECT department_id, 0, 1 FROM students) x WHERE department_id IS NOT NULL GROUP BY department_id ORDER BY department_id` },
    { label: 'sans IS NOT NULL (faux)', expect: F, sql: `SELECT COALESCE(t.department_id, s.department_id) AS department_id, COALESCE(t.nb, 0) AS nb_teachers, COALESCE(s.nb, 0) AS nb_students FROM (SELECT department_id, COUNT(*) nb FROM teachers GROUP BY 1) t FULL JOIN (SELECT department_id, COUNT(*) nb FROM students GROUP BY 1) s ON s.department_id = t.department_id ORDER BY 1` },
  ],
  'full-outer-04': [
    { label: 'UNION de deux LEFT JOIN', expect: P, sql: `SELECT c.name AS category_name, p.name AS product_name FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.price < 100 UNION ALL SELECT c.name, NULL FROM categories c WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id AND p.price < 100)` },
    { label: 'CTE + FULL JOIN', expect: P, sql: `WITH cheap AS (SELECT * FROM products WHERE price < 100) SELECT c.name AS category_name, p.name AS product_name FROM cheap p FULL OUTER JOIN categories c ON c.id = p.category_id` },
    { label: 'condition dans le ON (faux)', expect: F, sql: `SELECT c.name AS category_name, p.name AS product_name FROM categories c FULL JOIN products p ON p.category_id = c.id AND p.price < 100` },
    { label: '<= 100 (faux si produit à 100)', expect: F, sql: `SELECT c.name AS category_name, p.name AS product_name FROM categories c FULL JOIN (SELECT * FROM products WHERE price <= 100) p ON p.category_id = c.id` },
  ],
  'self-join-01': [
    { label: 'virgule + WHERE', expect: P, sql: `SELECT c.code AS course_code, c.title AS course_title, p.code AS prerequisite_code FROM courses c, courses p WHERE c.prerequisite_id = p.id ORDER BY 1` },
    { label: 'sous-requête scalaire', expect: P, sql: `SELECT code AS course_code, title AS course_title, (SELECT p.code FROM courses p WHERE p.id = c.prerequisite_id) AS prerequisite_code FROM courses c WHERE prerequisite_id IS NOT NULL ORDER BY code` },
  ],
  'self-join-02': [
    { label: 'sous-requête scalaire', expect: P, sql: `SELECT t.id AS teacher_id, t.first_name, t.last_name, (SELECT s.last_name FROM teachers s WHERE s.id = t.supervisor_id) AS supervisor_last_name FROM teachers t ORDER BY t.id` },
    { label: 'RIGHT JOIN', expect: P, sql: `SELECT t.id AS teacher_id, t.first_name, t.last_name, s.last_name AS supervisor_last_name FROM teachers s RIGHT JOIN teachers t ON t.supervisor_id = s.id ORDER BY 1` },
  ],
  'self-join-03': [
    { label: 'sous-requête corrélée', expect: P, sql: `SELECT id AS category_id, name AS category_name, (SELECT COUNT(*) FROM categories ch WHERE ch.parent_id = p.id) AS nb_subcategories FROM categories p ORDER BY id` },
    { label: 'LEFT JOIN sur agrégat', expect: P, sql: `SELECT p.id AS category_id, p.name AS category_name, COALESCE(x.n, 0) AS nb_subcategories FROM categories p LEFT JOIN (SELECT parent_id, COUNT(*) n FROM categories GROUP BY parent_id) x ON x.parent_id = p.id ORDER BY 1` },
    { label: 'COUNT(DISTINCT ch.name) (faux si homonymes)', expect: P, sql: `SELECT p.id AS category_id, p.name AS category_name, COUNT(ch.id) AS nb_subcategories FROM categories ch RIGHT JOIN categories p ON ch.parent_id = p.id GROUP BY p.id ORDER BY 1` },
  ],
  'self-join-04': [
    { label: 'a.id > b.id avec colonnes inversées', expect: P, sql: `SELECT b.id AS customer_id_1, a.id AS customer_id_2, a.city FROM customers a JOIN customers b ON a.city = b.city AND a.id > b.id ORDER BY 1, 2` },
    { label: 'virgule + WHERE <', expect: P, sql: `SELECT a.id AS customer_id_1, b.id AS customer_id_2, b.city FROM customers a, customers b WHERE a.city = b.city AND a.id < b.id ORDER BY 1, 2` },
    { label: 'a.id > b.id, a en premier (orientation inverse, doit échouer)', expect: F, sql: `SELECT a.id AS customer_id_1, b.id AS customer_id_2, a.city FROM customers a JOIN customers b ON a.city = b.city AND a.id > b.id ORDER BY 1, 2` },
  ],
  'self-join-05': [
    { label: 'CONCAT_WS (faux : chaîne vide ?)', expect: P, sql: `SELECT c.id AS customer_id, CASE WHEN s.id IS NOT NULL THEN s.first_name || ' ' || s.last_name END AS sponsor_name, CASE WHEN g.id IS NOT NULL THEN concat(g.first_name, ' ', g.last_name) END AS grand_sponsor_name FROM customers c LEFT JOIN customers s ON c.referred_by = s.id LEFT JOIN customers g ON s.referred_by = g.id ORDER BY 1` },
    { label: 'sous-requêtes scalaires', expect: P, sql: `SELECT c.id AS customer_id, (SELECT s.first_name || ' ' || s.last_name FROM customers s WHERE s.id = c.referred_by) AS sponsor_name, (SELECT g.first_name || ' ' || g.last_name FROM customers s JOIN customers g ON g.id = s.referred_by WHERE s.id = c.referred_by) AS grand_sponsor_name FROM customers c ORDER BY c.id` },
    { label: 'concat() sans CASE (faux : \' \' au lieu de NULL)', expect: F, sql: `SELECT c.id AS customer_id, concat(s.first_name, ' ', s.last_name) AS sponsor_name, concat(g.first_name, ' ', g.last_name) AS grand_sponsor_name FROM customers c LEFT JOIN customers s ON s.id = c.referred_by LEFT JOIN customers g ON g.id = s.referred_by ORDER BY 1` },
  ],
  'cross-join-01': [
    { label: 'virgule + sous-requête id', expect: P, sql: `SELECT s.id AS student_id, c.code AS course_code FROM students s, courses c WHERE s.department_id = (SELECT id FROM departments WHERE name = 'Informatique') AND c.department_id = s.department_id ORDER BY 1, 2` },
    { label: 'JOIN ON department égalité (sans CROSS)', expect: P, sql: `SELECT s.id AS student_id, c.code AS course_code FROM students s JOIN courses c ON c.department_id = s.department_id JOIN departments d ON d.id = s.department_id WHERE d.name = 'Informatique' ORDER BY s.id, c.code` },
    { label: 'CROSS JOIN de deux sous-requêtes', expect: P, sql: `SELECT s.id AS student_id, c.code AS course_code FROM (SELECT st.id FROM students st JOIN departments d ON d.id = st.department_id WHERE d.name = 'Informatique') s CROSS JOIN (SELECT co.code FROM courses co JOIN departments d ON d.id = co.department_id WHERE d.name = 'Informatique') c ORDER BY 1, 2` },
  ],
  'cross-join-02': [
    { label: 'CROSS + LEFT JOIN IS NULL (doublons si redoublement ?)', expect: P, sql: `SELECT DISTINCT s.id AS student_id, c.code AS course_code FROM students s JOIN departments d ON d.id = s.department_id JOIN courses c ON c.department_id = d.id LEFT JOIN enrollments e ON e.student_id = s.id AND e.course_id = c.id WHERE d.name = 'Informatique' AND e.student_id IS NULL ORDER BY 1, 2` },
    { label: 'EXCEPT', expect: P, sql: `SELECT * FROM (SELECT s.id AS student_id, c.code AS course_code FROM students s JOIN departments d ON d.id = s.department_id CROSS JOIN courses c WHERE d.name = 'Informatique' AND c.department_id = d.id EXCEPT SELECT e.student_id, c.code FROM enrollments e JOIN courses c ON c.id = e.course_id) x ORDER BY 1, 2` },
    { label: 'NOT IN sur paires (row)', expect: P, sql: `SELECT s.id AS student_id, c.code AS course_code FROM students s CROSS JOIN courses c JOIN departments d ON d.id = c.department_id WHERE d.name = 'Informatique' AND s.department_id = d.id AND (s.id, c.id) NOT IN (SELECT student_id, course_id FROM enrollments) ORDER BY 1, 2` },
  ],
  'cross-join-03': [
    { label: 'IN sous-requête', expect: P, sql: `SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_amount FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND o.customer_id IN (SELECT id FROM customers WHERE city = 'Paris') GROUP BY o.customer_id ORDER BY 1` },
    { label: 'virgules + WHERE complet', expect: P, sql: `SELECT c.id AS customer_id, SUM(oi.quantity * oi.unit_price) AS total_amount FROM customers c, orders o, order_items oi WHERE o.customer_id = c.id AND oi.order_id = o.id AND c.city = 'Paris' AND o.status IN ('pending', 'shipped', 'delivered') GROUP BY c.id ORDER BY c.id` },
  ],
  'cross-join-04': [
    { label: 'VALUES pour les mois', expect: P, sql: `SELECT p.name AS product_name, m.month, COUNT(o.id) AS nb_orders FROM products p CROSS JOIN (VALUES (1), (2), (3)) AS m(month) LEFT JOIN order_items oi ON oi.product_id = p.id LEFT JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled' AND o.order_date >= make_date(2026, m.month, 1) AND o.order_date < make_date(2026, m.month, 1) + interval '1 month' WHERE p.price < 30 GROUP BY p.id, p.name, m.month ORDER BY 1, 2` },
    { label: 'sous-requête scalaire + EXTRACT numeric en month', expect: P, sql: `SELECT p.name AS product_name, EXTRACT(MONTH FROM d.m) AS month, (SELECT COUNT(DISTINCT o.id) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE oi.product_id = p.id AND o.status <> 'cancelled' AND date_trunc('month', o.order_date) = d.m) AS nb_orders FROM products p CROSS JOIN generate_series(timestamp '2026-01-01', timestamp '2026-03-01', interval '1 month') AS d(m) WHERE p.price < 30 ORDER BY 1, 2` },
    { label: 'mois en bigint via DISTINCT', expect: P, sql: `WITH months AS (SELECT DISTINCT EXTRACT(MONTH FROM order_date)::int AS month FROM orders WHERE order_date >= '2026-01-01' AND order_date < '2026-04-01') SELECT p.name AS product_name, m.month, COUNT(x.order_id) AS nb_orders FROM products p CROSS JOIN months m LEFT JOIN (SELECT oi.product_id, oi.order_id, o.order_date FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled') x ON x.product_id = p.id AND x.order_date >= make_date(2026, m.month, 1) AND x.order_date < make_date(2026, m.month, 1) + 31 AND EXTRACT(MONTH FROM x.order_date) = m.month WHERE p.price < 30 GROUP BY p.id, p.name, m.month ORDER BY 1, 2` },
    { label: 'filtre statut dans WHERE (faux)', expect: F, sql: `SELECT p.name AS product_name, m.month, COUNT(o.id) AS nb_orders FROM products p CROSS JOIN generate_series(1,3) m(month) LEFT JOIN order_items oi ON oi.product_id = p.id LEFT JOIN orders o ON o.id = oi.order_id AND EXTRACT(MONTH FROM o.order_date) = m.month AND EXTRACT(YEAR FROM o.order_date) = 2026 WHERE p.price < 30 AND (o.status IS NULL OR o.status <> 'cancelled') GROUP BY p.id, p.name, m.month ORDER BY 1, 2` },
    { label: 'oubli de l\'année (faux si commandes 2025 en Q1)', expect: F, sql: `SELECT p.name AS product_name, m.month, COUNT(s.order_id) AS nb_orders FROM products p CROSS JOIN generate_series(1, 3) AS m(month) LEFT JOIN (SELECT oi.product_id, oi.order_id, o.order_date FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled') s ON s.product_id = p.id AND EXTRACT(MONTH FROM s.order_date) = m.month WHERE p.price < 30 GROUP BY p.id, p.name, m.month ORDER BY 1, 2` },
  ],
  'non-equi-01': [
    { label: '>= AND <=', expect: P, sql: `SELECT e.student_id, e.course_id, e.year, e.grade, b.letter FROM enrollments e JOIN grade_bands b ON e.grade >= b.min_grade AND e.grade <= b.max_grade ORDER BY 1, 2, 3` },
    { label: 'virgule + WHERE BETWEEN', expect: P, sql: `SELECT student_id, course_id, year, grade, letter FROM enrollments, grade_bands WHERE grade BETWEEN min_grade AND max_grade ORDER BY student_id, course_id, year` },
    { label: 'borne haute exclue >= min AND < max (Run OK, Submit KO attendu)', expect: F, sql: `SELECT e.student_id, e.course_id, e.year, e.grade, b.letter FROM enrollments e JOIN grade_bands b ON e.grade >= b.min_grade AND e.grade < b.max_grade ORDER BY 1, 2, 3` },
    { label: 'borne basse exclue > min AND <= max', expect: F, sql: `SELECT e.student_id, e.course_id, e.year, e.grade, b.letter FROM enrollments e JOIN grade_bands b ON e.grade > b.min_grade AND e.grade <= b.max_grade ORDER BY 1, 2, 3` },
  ],
  'non-equi-02': [
    { label: '>= AND <=', expect: P, sql: `SELECT b.name AS band_name, COUNT(p.id) AS nb_products FROM price_bands b LEFT JOIN products p ON p.price >= b.min_price AND p.price <= b.max_price GROUP BY b.id ORDER BY b.min_price` },
    { label: 'sous-requête scalaire', expect: P, sql: `SELECT name AS band_name, (SELECT COUNT(*) FROM products p WHERE p.price BETWEEN b.min_price AND b.max_price) AS nb_products FROM price_bands b ORDER BY min_price` },
    { label: 'borne haute exclue (Run OK, Submit KO attendu)', expect: F, sql: `SELECT b.name AS band_name, COUNT(p.id) AS nb_products FROM price_bands b LEFT JOIN products p ON p.price >= b.min_price AND p.price < b.max_price GROUP BY b.id ORDER BY b.min_price` },
    { label: 'borne basse exclue', expect: F, sql: `SELECT b.name AS band_name, COUNT(p.id) AS nb_products FROM price_bands b LEFT JOIN products p ON p.price > b.min_price AND p.price <= b.max_price GROUP BY b.id ORDER BY b.min_price` },
    { label: 'INNER JOIN (gamme vide perdue ?)', expect: F, sql: `SELECT b.name AS band_name, COUNT(p.id) AS nb_products FROM price_bands b JOIN products p ON p.price BETWEEN b.min_price AND b.max_price GROUP BY b.id ORDER BY b.min_price` },
  ],
  'non-equi-03': [
    { label: 'COALESCE(max_points, grande valeur)', expect: P, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, t.name AS tier_name FROM customers c JOIN loyalty_tiers t ON c.loyalty_points BETWEEN t.min_points AND COALESCE(t.max_points, 2147483647) ORDER BY 1` },
    { label: 'COALESCE(max_points, loyalty_points)', expect: P, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, t.name AS tier_name FROM customers c JOIN loyalty_tiers t ON c.loyalty_points >= t.min_points AND c.loyalty_points <= COALESCE(t.max_points, c.loyalty_points) ORDER BY c.id` },
    { label: 'LATERAL palier max min_points <=', expect: P, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, t.name AS tier_name FROM customers c CROSS JOIN LATERAL (SELECT name FROM loyalty_tiers WHERE min_points <= c.loyalty_points ORDER BY min_points DESC LIMIT 1) t ORDER BY 1` },
    { label: 'borne haute exclue + COALESCE (Run OK ?, Submit KO attendu)', expect: F, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, t.name AS tier_name FROM customers c JOIN loyalty_tiers t ON c.loyalty_points >= t.min_points AND (t.max_points IS NULL OR c.loyalty_points < t.max_points) ORDER BY 1` },
    { label: 'borne basse exclue', expect: F, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, t.name AS tier_name FROM customers c JOIN loyalty_tiers t ON c.loyalty_points > t.min_points AND (t.max_points IS NULL OR c.loyalty_points <= t.max_points) ORDER BY 1` },
    { label: 'COALESCE(max_points, 9999) (trop petit ?)', expect: F, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, t.name AS tier_name FROM customers c JOIN loyalty_tiers t ON c.loyalty_points BETWEEN t.min_points AND COALESCE(t.max_points, 9999) ORDER BY 1` },
  ],
  'non-equi-04': [
    { label: '>= AND <= + MAX', expect: P, sql: `SELECT oi.order_id, oi.product_id, MAX(pr.discount_pct) AS best_discount_pct FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled' JOIN promotions pr ON pr.product_id = oi.product_id AND o.order_date >= pr.start_date AND o.order_date <= pr.end_date GROUP BY 1, 2 ORDER BY 1, 2` },
    { label: 'DISTINCT ON', expect: P, sql: `SELECT DISTINCT ON (oi.order_id, oi.product_id) oi.order_id, oi.product_id, pr.discount_pct AS best_discount_pct FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN promotions pr ON pr.product_id = oi.product_id AND o.order_date BETWEEN pr.start_date AND pr.end_date WHERE o.status <> 'cancelled' ORDER BY oi.order_id, oi.product_id, pr.discount_pct DESC` },
    { label: 'sous-requête scalaire MAX', expect: P, sql: `SELECT * FROM (SELECT oi.order_id, oi.product_id, (SELECT MAX(discount_pct) FROM promotions pr WHERE pr.product_id = oi.product_id AND o.order_date BETWEEN pr.start_date AND pr.end_date) AS best_discount_pct FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled') x WHERE best_discount_pct IS NOT NULL ORDER BY 1, 2` },
    { label: 'end_date exclue (Run OK ?, Submit KO attendu)', expect: F, sql: `SELECT oi.order_id, oi.product_id, MAX(pr.discount_pct) AS best_discount_pct FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN promotions pr ON pr.product_id = oi.product_id AND o.order_date >= pr.start_date AND o.order_date < pr.end_date WHERE o.status <> 'cancelled' GROUP BY 1, 2 ORDER BY 1, 2` },
    { label: 'start_date exclue', expect: F, sql: `SELECT oi.order_id, oi.product_id, MAX(pr.discount_pct) AS best_discount_pct FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN promotions pr ON pr.product_id = oi.product_id AND o.order_date > pr.start_date AND o.order_date <= pr.end_date WHERE o.status <> 'cancelled' GROUP BY 1, 2 ORDER BY 1, 2` },
    { label: 'oubli du filtre cancelled', expect: F, sql: `SELECT oi.order_id, oi.product_id, MAX(pr.discount_pct) AS best_discount_pct FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN promotions pr ON pr.product_id = oi.product_id AND o.order_date BETWEEN pr.start_date AND pr.end_date GROUP BY 1, 2 ORDER BY 1, 2` },
  ],
};
