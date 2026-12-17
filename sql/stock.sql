-- sql/stock.sql
SELECT
  p.name                                                AS product,
  r.received_at                                         AS received_at,
  ri.id                                                 AS receipt_item_id,
  ri.qty - COALESCE(a.taken, 0)                         AS qty_left,
  ri.unit_cost_rub                                      AS unit_cost_rub,
  (ri.qty - COALESCE(a.taken, 0)) * ri.unit_cost_rub    AS value_rub
FROM receipt_items ri
JOIN receipts r  ON r.id = ri.receipt_id
JOIN products p  ON p.id = ri.product_id
LEFT JOIN (
  SELECT receipt_item_id, SUM(qty) AS taken
  FROM sale_item_allocations
  GROUP BY receipt_item_id
) a ON a.receipt_item_id = ri.id
WHERE ri.qty - COALESCE(a.taken, 0) > 0
ORDER BY p.name, r.received_at, ri.id;
