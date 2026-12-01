const F = 'fail' as const;
export default {
  'semi-join-04': [
    { label: 'price >= 200', expect: F, sql: `SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_amount FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status <> 'cancelled' AND EXISTS (SELECT 1 FROM order_items x JOIN products p ON p.id = x.product_id WHERE x.order_id = o.id AND p.price >= 200) GROUP BY o.customer_id ORDER BY o.customer_id` },
    { label: 'oubli cancelled', expect: F, sql: `SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_amount FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE EXISTS (SELECT 1 FROM order_items x JOIN products p ON p.id = x.product_id WHERE x.order_id = o.id AND p.price > 200) GROUP BY o.customer_id ORDER BY o.customer_id` },
  ],
};
