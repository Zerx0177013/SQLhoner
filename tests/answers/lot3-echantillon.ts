const P = 'pass' as const;
const F = 'fail' as const;
export default {
  'lateral-01': [
    { label: 'sans départage', expect: F, sql: `SELECT c.id AS customer_id, c.last_name, o.id AS order_id, o.order_date FROM customers c CROSS JOIN LATERAL (SELECT id, order_date FROM orders WHERE customer_id = c.id ORDER BY order_date DESC LIMIT 1) o ORDER BY c.id` },
    { label: 'DISTINCT ON', expect: P, sql: `SELECT c.id AS customer_id, c.last_name, o.id AS order_id, o.order_date FROM customers c JOIN (SELECT DISTINCT ON (customer_id) customer_id, id, order_date FROM orders ORDER BY customer_id, order_date DESC, id DESC) o ON o.customer_id = c.id ORDER BY 1` },
    { label: 'NOT EXISTS', expect: P, sql: `SELECT c.id AS customer_id, c.last_name, o.id AS order_id, o.order_date FROM customers c JOIN orders o ON o.customer_id = c.id WHERE NOT EXISTS (SELECT 1 FROM orders o2 WHERE o2.customer_id = o.customer_id AND (o2.order_date, o2.id) > (o.order_date, o.id)) ORDER BY 1` },
  ],
  'lateral-03': [
    { label: 'sans départage', expect: F, sql: `SELECT cat.id AS category_id, cat.name AS category_name, p.name AS product_name, p.price FROM categories cat LEFT JOIN LATERAL (SELECT name, price FROM products WHERE category_id = cat.id ORDER BY price DESC LIMIT 1) p ON true ORDER BY 1` },
    { label: 'LEFT JOIN + ROW_NUMBER', expect: P, sql: `SELECT cat.id AS category_id, cat.name AS category_name, r.name AS product_name, r.price FROM categories cat LEFT JOIN (SELECT name, price, category_id, ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY price DESC, id) rn FROM products) r ON r.category_id = cat.id AND r.rn = 1 ORDER BY 1` },
  ],
  'lateral-04': [
    { label: 'CTE ROW_NUMBER', expect: P, sql: `WITH d AS (SELECT id, customer_id, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC, id DESC) rn FROM orders WHERE status = 'delivered'), a AS (SELECT order_id, SUM(quantity * unit_price) amt FROM order_items GROUP BY order_id) SELECT d.customer_id, COUNT(*) AS nb_orders, SUM(a.amt) AS recent_amount FROM d JOIN a ON a.order_id = d.id WHERE d.rn <= 2 GROUP BY d.customer_id ORDER BY 1` },
    { label: 'LIMIT 1 au lieu de 2', expect: F, sql: `SELECT c.id AS customer_id, COUNT(DISTINCT o.id) AS nb_orders, SUM(oi.quantity * oi.unit_price) AS recent_amount FROM customers c CROSS JOIN LATERAL (SELECT id FROM orders WHERE customer_id = c.id AND status = 'delivered' ORDER BY order_date DESC, id DESC LIMIT 1) o JOIN order_items oi ON oi.order_id = o.id GROUP BY c.id ORDER BY 1` },
    { label: 'statut oublié', expect: F, sql: `SELECT c.id AS customer_id, COUNT(DISTINCT o.id) AS nb_orders, SUM(oi.quantity * oi.unit_price) AS recent_amount FROM customers c CROSS JOIN LATERAL (SELECT id FROM orders WHERE customer_id = c.id ORDER BY order_date DESC, id DESC LIMIT 2) o JOIN order_items oi ON oi.order_id = o.id GROUP BY c.id ORDER BY 1` },
  ],
  'on-vs-where-03': [
    { label: 'ON au lieu de WHERE sur la ville (tous clients)', expect: F, sql: `SELECT c.id AS customer_id, c.city, c.last_name, COUNT(o.id) AS nb_orders FROM customers c LEFT JOIN orders o ON o.customer_id = c.id AND c.city IN ('Lyon','Paris') GROUP BY c.id ORDER BY 1` },
    { label: 'sous-requête corrélée', expect: P, sql: `SELECT c.id AS customer_id, c.city, c.last_name, (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id) AS nb_orders FROM customers c WHERE c.city = 'Lyon' OR c.city = 'Paris' ORDER BY c.id` },
    { label: 'codé en dur', expect: F, sql: `SELECT * FROM (VALUES (1,'Lyon','Bernard',2),(2,'Paris','Saidi',2),(4,'Paris','Chevalier',1),(6,'Lyon','Lemaire',0),(9,'Paris','Perrin',2),(10,'Lyon','Gauthier',0)) t(customer_id, city, last_name, nb_orders) ORDER BY 1` },
  ],
  'on-vs-where-04': [
    { label: 'filtre statut dans le WHERE', expect: F, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE(SUM(oi.quantity),0) AS qty_sold FROM products p LEFT JOIN order_items oi ON oi.product_id = p.id LEFT JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled' GROUP BY 1,2 ORDER BY 3 DESC, 1` },
    { label: 'LEFT JOIN en cascade, CASE', expect: P, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity END),0) AS qty_sold FROM products p LEFT JOIN order_items oi ON oi.product_id = p.id LEFT JOIN orders o ON o.id = oi.order_id GROUP BY 1,2 ORDER BY 3 DESC, 1` },
    { label: 'sous-requête corrélée', expect: P, sql: `SELECT p.id AS product_id, p.name AS product_name, COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.product_id = p.id AND oi.order_id IN (SELECT id FROM orders WHERE status <> 'cancelled')),0) AS qty_sold FROM products p ORDER BY 3 DESC, 1` },
  ],
  'fan-out-03': [
    { label: 'JOIN direct items+payments', expect: F, sql: `SELECT o.id AS order_id, COUNT(oi.id) AS nb_lines, SUM(oi.quantity*oi.unit_price) AS items_total, SUM(p.amount) AS paid_total FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN payments p ON p.order_id=o.id GROUP BY 1 ORDER BY 1` },
    { label: 'sous-requêtes scalaires', expect: P, sql: `SELECT o.id AS order_id, (SELECT COUNT(*) FROM order_items WHERE order_id=o.id) AS nb_lines, (SELECT SUM(quantity*unit_price) FROM order_items WHERE order_id=o.id) AS items_total, (SELECT SUM(amount) FROM payments WHERE order_id=o.id) AS paid_total FROM orders o WHERE EXISTS (SELECT 1 FROM payments WHERE order_id=o.id) ORDER BY 1` },
  ],
  'fan-out-04': [
    { label: 'COUNT(*) après double jointure', expect: F, sql: `SELECT o.customer_id, COUNT(*) AS nb_orders, SUM(i.t) AS items_total, COALESCE(SUM(p.amount),0) AS paid_total FROM orders o JOIN (SELECT order_id, SUM(quantity*unit_price) t FROM order_items GROUP BY 1) i ON i.order_id=o.id LEFT JOIN payments p ON p.order_id=o.id WHERE o.status <> 'cancelled' GROUP BY 1 ORDER BY 1` },
    { label: 'DISTINCT sur montants (faux)', expect: F, sql: `SELECT o.customer_id, COUNT(DISTINCT o.id) AS nb_orders, SUM(DISTINCT oi.quantity*oi.unit_price) AS items_total, COALESCE(SUM(DISTINCT p.amount),0) AS paid_total FROM orders o JOIN order_items oi ON oi.order_id=o.id LEFT JOIN payments p ON p.order_id=o.id WHERE o.status <> 'cancelled' GROUP BY 1 ORDER BY 1` },
    { label: 'sous-requêtes scalaires', expect: P, sql: `SELECT o.customer_id, COUNT(*) AS nb_orders, SUM((SELECT SUM(quantity*unit_price) FROM order_items WHERE order_id=o.id)) AS items_total, SUM(COALESCE((SELECT SUM(amount) FROM payments WHERE order_id=o.id),0)) AS paid_total FROM orders o WHERE o.status <> 'cancelled' AND EXISTS (SELECT 1 FROM order_items WHERE order_id=o.id) GROUP BY 1 ORDER BY 1` },
  ],
  'using-natural-03': [
    { label: 'ON explicite et DATE()', expect: P, sql: `SELECT pay.id AS payment_id, o.id AS order_id, o.order_date, DATE(pay.paid_at) AS paid_on, DATE(pay.paid_at) - o.order_date AS delay_days FROM orders o INNER JOIN payments pay ON pay.order_id = o.id ORDER BY 1` },
    { label: 'NATURAL JOIN (id commun)', expect: F, sql: `SELECT id AS payment_id, id AS order_id, order_date, paid_at::date AS paid_on, 0 AS delay_days FROM payments NATURAL JOIN orders ORDER BY 1` },
  ],
  'using-natural-04': [
    { label: 'filtre année dans WHERE sur exams (examens sans 2026 perdus)', expect: F, sql: `SELECT s.id AS student_id, s.last_name, COUNT(x.id) AS nb_exams, COALESCE(SUM(x.coefficient),0) AS total_coefficient FROM students s JOIN enrollments e ON e.student_id=s.id JOIN exams x ON x.course_id=e.course_id AND x.year=e.year WHERE e.year=2026 GROUP BY 1,2 ORDER BY 3 DESC, 1` },
    { label: 'ON explicite + LEFT JOIN', expect: P, sql: `SELECT s.id AS student_id, s.last_name, COUNT(x.id) AS nb_exams, COALESCE(SUM(x.coefficient),0) AS total_coefficient FROM students s JOIN enrollments e ON e.student_id=s.id AND e.year=2026 LEFT JOIN exams x ON x.course_id=e.course_id AND x.year=2026 GROUP BY s.id, s.last_name ORDER BY nb_exams DESC, s.id` },
  ],
  'combined-01': [
    { label: 'moyenne sur toutes années', expect: F, sql: `SELECT c.code AS course_code, e.student_id, e.grade, (SELECT ROUND(AVG(grade),2) FROM enrollments x WHERE x.course_id=e.course_id) AS course_avg FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.year=2026 AND e.grade IS NOT NULL ORDER BY 1,2` },
    { label: 'fenêtre', expect: P, sql: `SELECT c.code AS course_code, e.student_id, e.grade, ROUND(AVG(e.grade) OVER (PARTITION BY e.course_id),2) AS course_avg FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.year=2026 AND e.grade IS NOT NULL ORDER BY 1,2` },
  ],
  'combined-03': [
    { label: 'moyenne sur tous les clients (0 inclus)', expect: F, sql: `WITH t AS (SELECT c.id, c.last_name, COALESCE(SUM(p.amount),0) AS total_paid FROM customers c LEFT JOIN orders o ON o.customer_id=c.id LEFT JOIN payments p ON p.order_id=o.id GROUP BY 1,2) SELECT id AS customer_id, last_name, total_paid FROM t WHERE total_paid > (SELECT AVG(total_paid) FROM t) ORDER BY 3 DESC, 1` },
    { label: '>= au lieu de >', expect: F, sql: `WITH paid AS (SELECT o.customer_id, SUM(p.amount) AS total_paid FROM payments p JOIN orders o ON o.id=p.order_id GROUP BY 1) SELECT c.id AS customer_id, c.last_name, pd.total_paid FROM paid pd JOIN customers c ON c.id=pd.customer_id WHERE pd.total_paid >= (SELECT AVG(total_paid) FROM paid) ORDER BY 3 DESC, 1` },
    { label: 'codé en dur', expect: F, sql: `SELECT * FROM (VALUES (9,'Perrin',1571.86),(1,'Bernard',1396.44)) t(customer_id,last_name,total_paid) ORDER BY 3 DESC` },
  ],
  'combined-04': [
    { label: 'seulement 2 niveaux (sans récursion)', expect: F, sql: `SELECT r.name AS root_name, COALESCE(SUM(oi.quantity*oi.unit_price),0) AS revenue FROM categories r LEFT JOIN categories c ON c.id=r.id OR c.parent_id=r.id LEFT JOIN products p ON p.category_id=c.id LEFT JOIN order_items oi ON oi.product_id=p.id LEFT JOIN orders o ON o.id=oi.order_id AND o.status<>'cancelled' WHERE r.parent_id IS NULL GROUP BY r.id, r.name ORDER BY 1` },
    { label: 'annulées non exclues', expect: F, sql: `WITH RECURSIVE tree AS (SELECT id, id AS root_id FROM categories WHERE parent_id IS NULL UNION ALL SELECT c.id, t.root_id FROM categories c JOIN tree t ON c.parent_id=t.id) SELECT r.name AS root_name, COALESCE(SUM(oi.quantity*oi.unit_price),0) AS revenue FROM categories r JOIN tree t ON t.root_id=r.id LEFT JOIN products p ON p.category_id=t.id LEFT JOIN order_items oi ON oi.product_id=p.id WHERE r.parent_id IS NULL GROUP BY r.id, r.name ORDER BY 1` },
  ],
};
