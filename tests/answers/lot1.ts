const P = 'pass' as const, F = 'fail' as const;
export default {
  'inner-join-01': [
    { label: 'jointure virgule + WHERE', expect: P, sql: `SELECT c.code AS course_code, c.title AS course_title, d.name AS department_name FROM courses c, departments d WHERE c.department_id = d.id ORDER BY c.code` },
    { label: 'sous-requête scalaire, ORDER BY 1', expect: P, sql: `SELECT code AS course_code, title AS course_title, (SELECT name FROM departments WHERE id = courses.department_id) AS department_name FROM courses ORDER BY 1` },
  ],
  'inner-join-02': [
    { label: 'INNER JOIN inversé', expect: P, sql: `SELECT p.id AS product_id, p.name AS product_name, p.price, c.name AS category_name FROM categories c INNER JOIN products p ON p.category_id = c.id ORDER BY p.id` },
    { label: 'virgule + WHERE, alias price explicite', expect: P, sql: `SELECT p.id AS product_id, p.name AS product_name, p.price AS price, c.name AS category_name FROM products p, categories c WHERE c.id = p.category_id ORDER BY 1` },
  ],
  'inner-join-03': [
    { label: 'virgule + WHERE', expect: P, sql: `SELECT s.id AS student_id, s.first_name, s.last_name, t.last_name AS advisor_last_name FROM students s, teachers t WHERE s.advisor_id = t.id ORDER BY s.id` },
    { label: 'teachers en premier', expect: P, sql: `SELECT s.id AS student_id, s.first_name, s.last_name, t.last_name AS advisor_last_name FROM teachers t JOIN students s ON s.advisor_id = t.id ORDER BY student_id` },
  ],
  'inner-join-04': [
    { label: '>= order_date + 1', expect: P, sql: `SELECT p.id AS payment_id, o.id AS order_id, o.order_date, CAST(p.paid_at AS date) AS paid_on, p.amount FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.paid_at >= o.order_date + 1 ORDER BY p.id` },
    { label: 'date_trunc (paid_on en timestamp)', expect: P, sql: `SELECT p.id AS payment_id, p.order_id, o.order_date, date_trunc('day', p.paid_at) AS paid_on, p.amount FROM payments p JOIN orders o ON o.id = p.order_id WHERE date_trunc('day', p.paid_at) > o.order_date ORDER BY payment_id` },
  ],
  'inner-join-05': [
    { label: 'agrégat en sous-requête', expect: P, sql: `SELECT s.first_name, s.last_name, g.nb_grades, g.avg_grade FROM students s JOIN (SELECT student_id, COUNT(grade) AS nb_grades, ROUND(AVG(grade), 2) AS avg_grade FROM enrollments WHERE grade IS NOT NULL GROUP BY student_id) g ON g.student_id = s.id` },
    { label: 'COUNT(*) + HAVING, trié', expect: P, sql: `SELECT s.first_name, s.last_name, COUNT(e.grade) AS nb_grades, ROUND(AVG(e.grade), 2) AS avg_grade FROM students s JOIN enrollments e ON e.student_id = s.id GROUP BY s.id HAVING COUNT(e.grade) > 0 ORDER BY s.last_name` },
  ],
  'multi-table-01': [
    { label: 'depuis students, année dans ON', expect: P, sql: `SELECT s.id AS student_id, s.first_name, s.last_name, c.code AS course_code, c.title AS course_title FROM students s JOIN enrollments e ON e.student_id = s.id AND e.year = 2026 JOIN courses c ON c.id = e.course_id ORDER BY s.id, c.code` },
    { label: 'virgules + WHERE', expect: P, sql: `SELECT s.id AS student_id, s.first_name, s.last_name, c.code AS course_code, c.title AS course_title FROM enrollments e, students s, courses c WHERE s.id = e.student_id AND c.id = e.course_id AND e.year = 2026 ORDER BY 1, 4` },
  ],
  'multi-table-02': [
    { label: 'status IN (...)', expect: P, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, SUM(oi.quantity) AS nb_items FROM orders o JOIN customers c ON c.id = o.customer_id JOIN order_items oi ON oi.order_id = o.id WHERE o.status IN ('pending','shipped','delivered') GROUP BY c.id ORDER BY nb_items DESC, c.id` },
    { label: 'agrégat en sous-requête', expect: P, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, x.nb_items FROM customers c JOIN (SELECT o.customer_id, SUM(oi.quantity) AS nb_items FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY o.customer_id) x ON x.customer_id = c.id ORDER BY 4 DESC, 1` },
    { label: 'oubli du filtre cancelled', expect: F, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, SUM(oi.quantity) AS nb_items FROM customers c JOIN orders o ON o.customer_id = c.id JOIN order_items oi ON oi.order_id = o.id GROUP BY c.id ORDER BY nb_items DESC, customer_id` },
  ],
  'multi-table-03': [
    { label: 'LEFT JOIN departments (étudiant sans filière gardé)', expect: P, sql: `SELECT s.first_name, s.last_name, d.name AS department_name, COUNT(e.course_id) AS nb_enrollments FROM students s JOIN enrollments e ON e.student_id = s.id LEFT JOIN departments d ON d.id = s.department_id GROUP BY s.id, d.name` },
    { label: 'comptage en sous-requête', expect: P, sql: `SELECT s.first_name, s.last_name, d.name AS department_name, n.cnt AS nb_enrollments FROM (SELECT student_id, COUNT(*) AS cnt FROM enrollments GROUP BY student_id) n JOIN students s ON s.id = n.student_id JOIN departments d ON d.id = s.department_id ORDER BY s.last_name` },
  ],
  'multi-table-04': [
    { label: 'paires distinctes puis COUNT(*)', expect: P, sql: `SELECT d.name AS department_name, COUNT(*) AS nb_students FROM (SELECT DISTINCT c.department_id, e.student_id FROM courses c JOIN enrollments e ON e.course_id = c.id WHERE e.year = 2026) x JOIN departments d ON d.id = x.department_id GROUP BY d.name ORDER BY 2 DESC, 1` },
    { label: 'COUNT(DISTINCT s.id) via students', expect: P, sql: `SELECT d.name AS department_name, COUNT(DISTINCT s.id) AS nb_students FROM enrollments e JOIN students s ON s.id = e.student_id JOIN courses c ON c.id = e.course_id AND e.year = 2026 JOIN departments d ON d.id = c.department_id GROUP BY d.name ORDER BY nb_students DESC, department_name ASC` },
  ],
  'multi-table-05': [
    { label: 'depuis order_items, status IN', expect: P, sql: `SELECT cat.id AS category_id, cat.name AS category_name, SUM(oi.unit_price * oi.quantity) AS revenue FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status IN ('pending','shipped','delivered') JOIN products p ON p.id = oi.product_id JOIN categories cat ON cat.id = p.category_id GROUP BY cat.id ORDER BY revenue DESC, category_id` },
    { label: 'NOT EXISTS commande annulée', expect: P, sql: `SELECT cat.id AS category_id, cat.name AS category_name, SUM(oi.quantity * oi.unit_price) AS revenue FROM categories cat JOIN products p ON p.category_id = cat.id JOIN order_items oi ON oi.product_id = p.id WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = oi.order_id AND o.status = 'cancelled') GROUP BY cat.id, cat.name ORDER BY 3 DESC, 1` },
  ],
  'left-right-01': [
    { label: 'RIGHT JOIN', expect: P, sql: `SELECT c.code AS course_code, c.title AS course_title, t.last_name AS teacher_last_name FROM teachers t RIGHT JOIN courses c ON c.teacher_id = t.id ORDER BY c.code` },
    { label: 'sous-requête scalaire', expect: P, sql: `SELECT c.code AS course_code, c.title AS course_title, (SELECT t.last_name FROM teachers t WHERE t.id = c.teacher_id) AS teacher_last_name FROM courses c ORDER BY 1` },
  ],
  'left-right-02': [
    { label: 'comptage en sous-requête + COALESCE', expect: P, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, COALESCE(n.cnt, 0) AS nb_orders FROM customers c LEFT JOIN (SELECT customer_id, COUNT(*) AS cnt FROM orders GROUP BY customer_id) n ON n.customer_id = c.id ORDER BY 4 DESC, 1` },
    { label: 'sous-requête scalaire', expect: P, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id) AS nb_orders FROM customers c ORDER BY nb_orders DESC, customer_id` },
  ],
  'left-right-03': [
    { label: 'RIGHT OUTER JOIN, condition inversée', expect: P, sql: `SELECT d.name AS department_name, t.id AS teacher_id, t.last_name AS teacher_last_name FROM teachers t RIGHT OUTER JOIN departments d ON t.department_id = d.id ORDER BY d.name, t.id` },
    { label: 'departments LEFT JOIN teachers (non conforme à la consigne)', expect: P, sql: `SELECT d.name AS department_name, t.id AS teacher_id, t.last_name AS teacher_last_name FROM departments d LEFT JOIN teachers t ON t.department_id = d.id ORDER BY 1, 2` },
  ],
  'left-right-04': [
    { label: 'LEFT JOIN sur jointure parenthésée', expect: P, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE(SUM(oi.quantity), 0) AS total_quantity FROM products p LEFT JOIN (order_items oi JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled') ON oi.product_id = p.id GROUP BY p.id ORDER BY total_quantity DESC, product_id` },
    { label: 'sous-requête scalaire', expect: P, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE((SELECT SUM(oi.quantity) FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.product_id = p.id AND o.status <> 'cancelled'), 0) AS total_quantity FROM products p ORDER BY 3 DESC, 1` },
    { label: 'deux LEFT JOIN + FILTER', expect: P, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE(SUM(oi.quantity) FILTER (WHERE o.status <> 'cancelled'), 0) AS total_quantity FROM products p LEFT JOIN order_items oi ON oi.product_id = p.id LEFT JOIN orders o ON o.id = oi.order_id GROUP BY p.id, p.name ORDER BY 3 DESC, 1` },
    { label: 'piège voisin (status dans ON du LEFT JOIN orders)', expect: F, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE(SUM(oi.quantity), 0) AS total_quantity FROM products p LEFT JOIN order_items oi ON oi.product_id = p.id LEFT JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled' GROUP BY p.id ORDER BY 3 DESC, 1` },
  ],
  'anti-join-01': [
    { label: 'NOT EXISTS', expect: P, sql: `SELECT c.id AS customer_id, c.first_name, c.last_name, c.email FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id) ORDER BY c.id` },
    { label: 'NOT IN (customer_id NOT NULL)', expect: P, sql: `SELECT id AS customer_id, first_name, last_name, email FROM customers WHERE id NOT IN (SELECT customer_id FROM orders) ORDER BY 1` },
  ],
  'anti-join-02': [
    { label: 'LEFT JOIN IS NULL', expect: P, sql: `SELECT c.code AS course_code, c.title AS course_title FROM courses c LEFT JOIN exams x ON x.course_id = c.id WHERE x.id IS NULL ORDER BY c.code` },
    { label: 'EXCEPT', expect: P, sql: `SELECT code AS course_code, title AS course_title FROM courses EXCEPT SELECT c.code, c.title FROM courses c JOIN exams x ON x.course_id = c.id ORDER BY 1` },
  ],
  'anti-join-03': [
    { label: 'LEFT JOIN IS NULL', expect: P, sql: `SELECT t.id AS teacher_id, t.first_name, t.last_name FROM teachers t LEFT JOIN students s ON s.advisor_id = t.id WHERE s.id IS NULL ORDER BY t.id` },
    { label: 'NOT IN avec filtre IS NOT NULL', expect: P, sql: `SELECT id AS teacher_id, first_name, last_name FROM teachers WHERE id NOT IN (SELECT advisor_id FROM students WHERE advisor_id IS NOT NULL) ORDER BY 1` },
  ],
  'anti-join-04': [
    { label: 'NOT EXISTS', expect: P, sql: `SELECT cat.id AS category_id, cat.name AS category_name FROM categories cat WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = cat.id) ORDER BY cat.id` },
    { label: 'NOT IN avec filtre IS NOT NULL', expect: P, sql: `SELECT id AS category_id, name AS category_name FROM categories WHERE id NOT IN (SELECT category_id FROM products WHERE category_id IS NOT NULL) ORDER BY 1` },
  ],
  'anti-join-05': [
    { label: 'LEFT JOIN, année dans ON', expect: P, sql: `SELECT s.id AS student_id, s.first_name, s.last_name FROM students s LEFT JOIN enrollments e ON e.student_id = s.id AND e.year = 2026 WHERE e.student_id IS NULL ORDER BY s.id` },
    { label: 'NOT IN (student_id NOT NULL)', expect: P, sql: `SELECT id AS student_id, first_name, last_name FROM students WHERE id NOT IN (SELECT student_id FROM enrollments WHERE year = 2026) ORDER BY 1` },
    { label: 'piège LEFT JOIN année dans WHERE', expect: F, sql: `SELECT DISTINCT s.id AS student_id, s.first_name, s.last_name FROM students s LEFT JOIN enrollments e ON e.student_id = s.id WHERE e.student_id IS NULL OR e.year <> 2026 ORDER BY 1` },
  ],
  'on-vs-where-01': [
    { label: 'sous-requête scalaire', expect: P, sql: `SELECT c.title AS course_title, (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.year = 2026) AS nb_students FROM courses c ORDER BY 2 DESC, 1` },
    { label: 'SUM(CASE) sur LEFT JOIN sans filtre, GROUP BY title', expect: P, sql: `SELECT c.title AS course_title, SUM(CASE WHEN e.year = 2026 THEN 1 ELSE 0 END) AS nb_students FROM courses c LEFT JOIN enrollments e ON e.course_id = c.id GROUP BY c.title ORDER BY nb_students DESC, course_title` },
    { label: 'COUNT(DISTINCT) sur sous-requête filtrée', expect: P, sql: `SELECT c.title AS course_title, COUNT(DISTINCT e.student_id) AS nb_students FROM courses c LEFT JOIN (SELECT * FROM enrollments WHERE year = 2026) e ON e.course_id = c.id GROUP BY c.id ORDER BY 2 DESC, 1` },
  ],
};
