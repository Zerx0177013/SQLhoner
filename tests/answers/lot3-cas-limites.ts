// Cas limites ajoutés au jeu caché pour le lot 3 : chaque réponse fautive
// ci-dessous passait auparavant sur les données cachées, elle doit échouer.
const F = 'fail' as const;
export default {
  'combined-02': [
    { label: 'DISTINCT oublié (cours validé deux fois)', expect: F, sql: `WITH t AS (SELECT s.id, s.department_id, COALESCE(SUM(c.credits), 0) AS credits FROM students s LEFT JOIN enrollments e ON e.student_id = s.id AND e.grade >= 10 LEFT JOIN courses c ON c.id = e.course_id WHERE s.department_id IS NOT NULL GROUP BY s.id) SELECT d.name AS department_name, t.id AS student_id, t.credits, DENSE_RANK() OVER (PARTITION BY t.department_id ORDER BY t.credits DESC) AS rank_in_dept FROM t JOIN departments d ON d.id = t.department_id ORDER BY 1, 4, 2` },
  ],
  'combined-05': [
    { label: 'filtre previous_grade IS NOT NULL', expect: F, sql: `WITH h AS (SELECT e.student_id, e.course_id, e.year, e.grade, LAG(e.grade) OVER (PARTITION BY e.student_id, e.course_id ORDER BY e.year) AS previous_grade FROM enrollments e) SELECT h.student_id, c.code AS course_code, h.year, h.grade, h.previous_grade, h.grade - h.previous_grade AS delta FROM h JOIN courses c ON c.id = h.course_id WHERE h.previous_grade IS NOT NULL ORDER BY 1, 2, 3` },
  ],
  'using-natural-02': [
    { label: 'JOIN interne USING (examen sans inscrit perdu)', expect: F, sql: `SELECT x.id AS exam_id, course_id, year, COUNT(e.student_id) AS nb_students FROM exams x JOIN enrollments e USING (course_id, year) GROUP BY x.id, course_id, year ORDER BY 1` },
  ],
  'lateral-01': [
    { label: 'départage par id croissant', expect: F, sql: `SELECT c.id AS customer_id, c.last_name, o.id AS order_id, o.order_date FROM customers c CROSS JOIN LATERAL (SELECT id, order_date FROM orders WHERE customer_id = c.id ORDER BY order_date DESC, id LIMIT 1) o ORDER BY c.id` },
  ],
  'lateral-03': [
    { label: 'sans départage (107 inséré après 111)', expect: F, sql: `SELECT cat.id AS category_id, cat.name AS category_name, p.name AS product_name, p.price FROM categories cat LEFT JOIN LATERAL (SELECT name, price FROM products WHERE category_id = cat.id ORDER BY price DESC LIMIT 1) p ON true ORDER BY 1` },
    { label: 'départage par id décroissant', expect: F, sql: `SELECT cat.id AS category_id, cat.name AS category_name, p.name AS product_name, p.price FROM categories cat LEFT JOIN LATERAL (SELECT name, price FROM products WHERE category_id = cat.id ORDER BY price DESC, id DESC LIMIT 1) p ON true ORDER BY 1` },
  ],
  'combined-03': [
    { label: '>= au lieu de > (client 204 égal à la moyenne)', expect: F, sql: `WITH paid AS (SELECT o.customer_id, SUM(p.amount) AS total_paid FROM payments p JOIN orders o ON o.id = p.order_id GROUP BY o.customer_id) SELECT c.id AS customer_id, c.last_name, pd.total_paid FROM paid pd JOIN customers c ON c.id = pd.customer_id WHERE pd.total_paid >= (SELECT AVG(total_paid) FROM paid) ORDER BY 3 DESC, 1` },
  ],
  'lateral-04': [
    { label: 'départage par id croissant', expect: F, sql: `SELECT c.id AS customer_id, COUNT(DISTINCT o.id) AS nb_orders, SUM(oi.quantity * oi.unit_price) AS recent_amount FROM customers c CROSS JOIN LATERAL (SELECT id FROM orders WHERE customer_id = c.id AND status = 'delivered' ORDER BY order_date DESC, id LIMIT 2) o JOIN order_items oi ON oi.order_id = o.id GROUP BY c.id ORDER BY 1` },
  ],
};
