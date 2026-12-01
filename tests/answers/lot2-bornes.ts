const F = 'fail' as const;
const base = (onExtra: string, where = '', count = 'COUNT(s.order_id)', sub = "WHERE o.status <> 'cancelled'") => `SELECT p.name AS product_name, m.month, ${count} AS nb_orders FROM products p CROSS JOIN generate_series(1, 3) AS m(month) LEFT JOIN (SELECT oi.product_id, oi.order_id, o.order_date FROM order_items oi JOIN orders o ON o.id = oi.order_id ${sub}) s ON s.product_id = p.id ${onExtra} WHERE p.price < 30 ${where} GROUP BY p.id, p.name, m.month ORDER BY 1, 2`;
export default {
  'cross-join-04': [
    { label: 'oubli du filtre cancelled', expect: F, sql: base("AND EXTRACT(YEAR FROM s.order_date) = 2026 AND EXTRACT(MONTH FROM s.order_date) = m.month", '', 'COUNT(s.order_id)', '') },
    { label: 'COUNT(*)', expect: F, sql: base("AND EXTRACT(YEAR FROM s.order_date) = 2026 AND EXTRACT(MONTH FROM s.order_date) = m.month", '', 'COUNT(*)') },
    { label: 'année dans le WHERE', expect: F, sql: base("AND EXTRACT(MONTH FROM s.order_date) = m.month", 'AND EXTRACT(YEAR FROM s.order_date) = 2026') },
    { label: 'price <= 30', expect: F, sql: base("AND EXTRACT(YEAR FROM s.order_date) = 2026 AND EXTRACT(MONTH FROM s.order_date) = m.month").replace('p.price < 30', 'p.price <= 30') },
    { label: 'COUNT(oi lignes) = commandes (PK order_id, product_id)', expect: 'pass' as const, sql: `SELECT p.name AS product_name, m.month, COUNT(oi.order_id) AS nb_orders FROM products p CROSS JOIN generate_series(1,3) m(month) LEFT JOIN (order_items oi JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled' AND o.order_date >= '2026-01-01' AND o.order_date < '2026-04-01') ON oi.product_id = p.id AND EXTRACT(MONTH FROM o.order_date) = m.month WHERE p.price < 30 GROUP BY p.id, p.name, m.month ORDER BY 1, 2` },
  ],
  'semi-join-01': [
    { label: 'oubli du statut', expect: F, sql: `SELECT id AS customer_id, first_name, last_name FROM customers c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id) ORDER BY 1` },
  ],
  'self-join-04': [
  ],
  'full-outer-01': [
    { label: 'RIGHT JOIN', expect: F, sql: `SELECT c.name AS category_name, p.name AS product_name FROM categories c RIGHT JOIN products p ON p.category_id = c.id` },
  ],
};
