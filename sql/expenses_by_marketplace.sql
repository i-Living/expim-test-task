-- sql/expenses_by_marketplace.sql
SELECT
  m.code                                                           AS marketplace,
  CASE WHEN x.sale_item_id IS NULL THEN 'unlinked' ELSE x.kind END AS kind,
  SUM(x.amount_rub)                                                AS amount_rub
FROM (
  SELECT e.marketplace_id, e.sale_item_id, e.kind, e.amount_rub
  FROM expenses e
  UNION ALL
  SELECT s.marketplace_id, si.id AS sale_item_id, 'commission' AS kind, -ri.fee_refund_rub AS amount_rub
  FROM return_items ri
  JOIN sale_items si ON si.id = ri.sale_item_id
  JOIN sales s       ON s.id = si.sale_id
  WHERE ri.fee_refund_rub <> 0
) x
JOIN marketplaces m ON m.id = x.marketplace_id
GROUP BY 1, 2
ORDER BY 1, 2;
