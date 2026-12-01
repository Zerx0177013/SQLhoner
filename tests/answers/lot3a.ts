const P = 'pass' as const, F = 'fail' as const;
export default {
  'on-vs-where-02': [
    { label: 'sous-requête dans le LEFT JOIN', expect: P, sql: `SELECT c.id AS customer_id, c.last_name, o.id AS order_id, o.order_date FROM customers c LEFT JOIN (SELECT * FROM orders WHERE status = 'delivered') o ON o.customer_id = c.id ORDER BY 1, 3` },
    { label: 'WHERE ... OR o.id IS NULL (faux)', expect: F, sql: `SELECT c.id AS customer_id, c.last_name, o.id AS order_id, o.order_date FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.status = 'delivered' OR o.id IS NULL ORDER BY 1, 3` },
    { label: 'JOIN interne (faux)', expect: F, sql: `SELECT c.id AS customer_id, c.last_name, o.id AS order_id, o.order_date FROM customers c JOIN orders o ON o.customer_id = c.id AND o.status = 'delivered' ORDER BY 1, 3` },
  ],
  'on-vs-where-03': [
    { label: 'sous-requête corrélée', expect: P, sql: `SELECT c.id AS customer_id, c.city, c.last_name, (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id) AS nb_orders FROM customers c WHERE c.city IN ('Lyon', 'Paris') ORDER BY 1` },
    { label: 'JOIN interne (faux)', expect: F, sql: `SELECT c.id AS customer_id, c.city, c.last_name, COUNT(o.id) AS nb_orders FROM customers c JOIN orders o ON o.customer_id = c.id WHERE c.city IN ('Lyon', 'Paris') GROUP BY c.id ORDER BY 1` },
    { label: 'COUNT(*) (faux)', expect: F, sql: `SELECT c.id AS customer_id, c.city, c.last_name, COUNT(*) AS nb_orders FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE c.city IN ('Lyon', 'Paris') GROUP BY c.id ORDER BY 1` },
  ],
  'on-vs-where-04': [
    { label: 'SUM(CASE) sur LEFT JOIN en chaîne', expect: P, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity END), 0) AS qty_sold FROM products p LEFT JOIN order_items oi ON oi.product_id = p.id LEFT JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled' GROUP BY p.id ORDER BY 3 DESC, 1` },
    { label: 'sous-requête agrégée', expect: P, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE(q.qty, 0) AS qty_sold FROM products p LEFT JOIN (SELECT oi.product_id, SUM(oi.quantity) qty FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled' GROUP BY oi.product_id) q ON q.product_id = p.id ORDER BY 3 DESC, 1` },
    { label: 'filtre de statut dans le WHERE (faux)', expect: F, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE(SUM(oi.quantity), 0) AS qty_sold FROM products p LEFT JOIN order_items oi ON oi.product_id = p.id LEFT JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled' GROUP BY p.id ORDER BY 3 DESC, 1` },
    { label: 'WHERE status <> cancelled OR o.id IS NULL (faux)', expect: F, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE(SUM(oi.quantity), 0) AS qty_sold FROM products p LEFT JOIN order_items oi ON oi.product_id = p.id LEFT JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled' OR o.id IS NULL GROUP BY p.id ORDER BY 3 DESC, 1` },
  ],
  'fan-out-01': [
    { label: 'sous-requête DISTINCT', expect: P, sql: `SELECT d.name AS department_name, COUNT(*) AS nb_students FROM departments d JOIN (SELECT DISTINCT c.department_id, e.student_id FROM courses c JOIN enrollments e ON e.course_id = c.id) x ON x.department_id = d.id GROUP BY d.id ORDER BY 2 DESC, 1` },
    { label: 'COUNT(*) (faux)', expect: F, sql: `SELECT d.name AS department_name, COUNT(*) AS nb_students FROM departments d JOIN courses c ON c.department_id = d.id JOIN enrollments e ON e.course_id = c.id GROUP BY d.id ORDER BY 2 DESC, 1` },
    { label: 'filière de l étudiant au lieu du cours (faux)', expect: F, sql: `SELECT d.name AS department_name, COUNT(DISTINCT s.id) AS nb_students FROM departments d JOIN students s ON s.department_id = d.id JOIN enrollments e ON e.student_id = s.id GROUP BY d.id ORDER BY 2 DESC, 1` },
  ],
  'fan-out-02': [
    { label: 'sous-requêtes scalaires', expect: P, sql: `SELECT c.code AS course_code, (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.year = 2026) AS nb_students, (SELECT COUNT(*) FROM exams x WHERE x.course_id = c.id AND x.year = 2026) AS nb_exams FROM courses c WHERE EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.year = 2026) ORDER BY 1` },
    { label: 'JOIN interne sur exams (faux)', expect: F, sql: `SELECT c.code AS course_code, COUNT(DISTINCT e.student_id) AS nb_students, COUNT(DISTINCT x.id) AS nb_exams FROM courses c JOIN enrollments e ON e.course_id = c.id AND e.year = 2026 JOIN exams x ON x.course_id = c.id AND x.year = 2026 GROUP BY c.id ORDER BY 1` },
    { label: 'année des examens oubliée (faux)', expect: F, sql: `SELECT c.code AS course_code, COUNT(DISTINCT e.student_id) AS nb_students, COUNT(DISTINCT x.id) AS nb_exams FROM courses c JOIN enrollments e ON e.course_id = c.id AND e.year = 2026 LEFT JOIN exams x ON x.course_id = c.id GROUP BY c.id ORDER BY 1` },
  ],
  'fan-out-03': [
    { label: 'sous-requêtes scalaires', expect: P, sql: `SELECT o.id AS order_id, (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS nb_lines, (SELECT SUM(quantity * unit_price) FROM order_items i WHERE i.order_id = o.id) AS items_total, (SELECT SUM(amount) FROM payments p WHERE p.order_id = o.id) AS paid_total FROM orders o WHERE EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id) ORDER BY 1` },
    { label: 'SUM(DISTINCT) (faux)', expect: F, sql: `SELECT o.id AS order_id, COUNT(DISTINCT oi.product_id) AS nb_lines, SUM(DISTINCT oi.quantity * oi.unit_price) AS items_total, SUM(DISTINCT p.amount) AS paid_total FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN payments p ON p.order_id = o.id GROUP BY o.id ORDER BY 1` },
    { label: 'division par COUNT (contournement)', expect: P, sql: `SELECT o.id AS order_id, COUNT(DISTINCT oi.product_id) AS nb_lines, SUM(oi.quantity * oi.unit_price) / COUNT(DISTINCT p.id) AS items_total, SUM(p.amount) / COUNT(DISTINCT oi.product_id) AS paid_total FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN payments p ON p.order_id = o.id GROUP BY o.id ORDER BY 1` },
  ],
  'fan-out-04': [
    { label: 'sous-requêtes scalaires par commande', expect: P, sql: `SELECT customer_id, COUNT(*) AS nb_orders, SUM(it) AS items_total, SUM(pd) AS paid_total FROM (SELECT o.customer_id, (SELECT SUM(quantity * unit_price) FROM order_items i WHERE i.order_id = o.id) it, (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.order_id = o.id) pd FROM orders o WHERE o.status <> 'cancelled') t GROUP BY customer_id ORDER BY 1` },
    { label: 'agrégats corrects mais JOIN payments (faux)', expect: F, sql: `WITH i AS (SELECT order_id, SUM(quantity * unit_price) t FROM order_items GROUP BY 1), p AS (SELECT order_id, SUM(amount) t FROM payments GROUP BY 1) SELECT o.customer_id, COUNT(*) AS nb_orders, SUM(i.t) AS items_total, SUM(p.t) AS paid_total FROM orders o JOIN i ON i.order_id = o.id JOIN p ON p.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY 1 ORDER BY 1` },
    { label: 'SUM(DISTINCT) (faux)', expect: F, sql: `SELECT o.customer_id, COUNT(DISTINCT o.id) AS nb_orders, SUM(DISTINCT oi.quantity * oi.unit_price) AS items_total, COALESCE(SUM(DISTINCT p.amount), 0) AS paid_total FROM orders o JOIN order_items oi ON oi.order_id = o.id LEFT JOIN payments p ON p.order_id = o.id WHERE o.status <> 'cancelled' GROUP BY 1 ORDER BY 1` },
    { label: 'statut annulé oublié (faux)', expect: F, sql: `WITH i AS (SELECT order_id, SUM(quantity * unit_price) t FROM order_items GROUP BY 1), p AS (SELECT order_id, SUM(amount) t FROM payments GROUP BY 1) SELECT o.customer_id, COUNT(*) AS nb_orders, SUM(i.t) AS items_total, COALESCE(SUM(p.t), 0) AS paid_total FROM orders o JOIN i ON i.order_id = o.id LEFT JOIN p ON p.order_id = o.id GROUP BY 1 ORDER BY 1` },
  ],
  'using-natural-01': [
    { label: 'USING impossible, ON inversé', expect: P, sql: `SELECT x.id AS exam_id, x.name AS exam_name, x.exam_date, c.title AS course_title FROM courses c JOIN exams x ON x.course_id = c.id AND x.year = 2026 ORDER BY 3, 1` },
    { label: 'année oubliée (faux)', expect: F, sql: `SELECT x.id AS exam_id, x.name AS exam_name, x.exam_date, c.title AS course_title FROM exams x JOIN courses c ON c.id = x.course_id ORDER BY 3, 1` },
  ],
  'using-natural-02': [
    { label: 'ON explicite', expect: P, sql: `SELECT x.id AS exam_id, x.course_id, x.year, COUNT(e.student_id) AS nb_students FROM exams x LEFT JOIN enrollments e ON e.course_id = x.course_id AND e.year = x.year GROUP BY x.id ORDER BY 1` },
    { label: 'NATURAL JOIN interne (perd un examen sans inscrit)', expect: F, sql: `SELECT x.id AS exam_id, course_id, year, COUNT(*) AS nb_students FROM exams x NATURAL JOIN enrollments e GROUP BY x.id, course_id, year ORDER BY 1` },
    { label: 'ON course_id seulement (faux)', expect: F, sql: `SELECT x.id AS exam_id, x.course_id, x.year, COUNT(e.student_id) AS nb_students FROM exams x JOIN enrollments e ON e.course_id = x.course_id GROUP BY x.id ORDER BY 1` },
  ],
  'using-natural-03': [
    { label: 'orders en premier', expect: P, sql: `SELECT p.id AS payment_id, p.order_id, o.order_date, CAST(p.paid_at AS date) AS paid_on, CAST(p.paid_at AS date) - o.order_date AS delay_days FROM orders o JOIN payments p ON p.order_id = o.id ORDER BY 1` },
    { label: 'JOIN USING (id) (faux)', expect: F, sql: `SELECT id AS payment_id, order_id, order_date, paid_at::date AS paid_on, paid_at::date - order_date AS delay_days FROM payments JOIN orders USING (id) ORDER BY 1` },
  ],
  'using-natural-04': [
    { label: 'ON explicite + filtre dans ON', expect: P, sql: `SELECT s.id AS student_id, s.last_name, COUNT(x.id) AS nb_exams, COALESCE(SUM(x.coefficient), 0) AS total_coefficient FROM students s JOIN enrollments e ON e.student_id = s.id AND e.year = 2026 LEFT JOIN exams x ON x.course_id = e.course_id AND x.year = e.year GROUP BY s.id ORDER BY 3 DESC, 1` },
    { label: 'NATURAL entre enrollments et exams d abord', expect: P, sql: `SELECT s.id AS student_id, s.last_name, COUNT(x.id) AS nb_exams, COALESCE(SUM(x.coefficient), 0) AS total_coefficient FROM enrollments e NATURAL LEFT JOIN exams x JOIN students s ON s.id = e.student_id WHERE year = 2026 GROUP BY s.id ORDER BY 3 DESC, 1` },
    { label: 'USING (course_id) seul (faux)', expect: F, sql: `SELECT s.id AS student_id, s.last_name, COUNT(x.id) AS nb_exams, COALESCE(SUM(x.coefficient), 0) AS total_coefficient FROM students s JOIN enrollments e ON e.student_id = s.id LEFT JOIN exams x USING (course_id) WHERE e.year = 2026 GROUP BY s.id ORDER BY 3 DESC, 1` },
    { label: 'JOIN interne sur exams (faux)', expect: F, sql: `SELECT s.id AS student_id, s.last_name, COUNT(x.id) AS nb_exams, COALESCE(SUM(x.coefficient), 0) AS total_coefficient FROM students s JOIN enrollments e ON e.student_id = s.id JOIN exams x USING (course_id, year) WHERE year = 2026 GROUP BY s.id ORDER BY 3 DESC, 1` },
  ],
};
