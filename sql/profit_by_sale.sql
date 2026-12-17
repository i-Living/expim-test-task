-- sql/profit_by_sale.sql
SELECT
  s.sold_at                                                      AS sold_at,
  s.doc_number                                                   AS sale_doc,
  m.code                                                         AS marketplace,
  p.name                                                         AS product,
  si.id                                                          AS sale_item_id,
  si.qty                                                         AS sold_qty,
  COALESCE(rt.returned_qty, 0)                                   AS returned_qty,
  COALESCE(rt.scrapped_qty, 0)                                   AS scrapped_qty,
  si.qty * si.unit_price_rub - COALESCE(rt.refund_rub, 0)        AS revenue_rub,
  COALESCE(a.cogs_rub, 0)                                        AS cogs_rub,
  COALESCE(e.expenses_rub, 0) - COALESCE(rt.fee_refund_rub, 0)   AS expenses_rub,
  si.qty * si.unit_price_rub - COALESCE(rt.refund_rub, 0)
    - COALESCE(a.cogs_rub, 0)
    - COALESCE(e.expenses_rub, 0)
    + COALESCE(rt.fee_refund_rub, 0)                             AS profit_rub
FROM sale_items si
JOIN sales s          ON s.id = si.sale_id
JOIN products p       ON p.id = si.product_id
JOIN marketplaces m   ON m.id = s.marketplace_id
LEFT JOIN (
  SELECT sale_item_id, SUM(qty * unit_cost_rub) AS cogs_rub
  FROM sale_item_allocations
  GROUP BY sale_item_id
) a ON a.sale_item_id = si.id
LEFT JOIN (
  SELECT sale_item_id, SUM(amount_rub) AS expenses_rub
  FROM expenses
  WHERE sale_item_id IS NOT NULL
  GROUP BY sale_item_id
) e ON e.sale_item_id = si.id
LEFT JOIN (
  SELECT
    sale_item_id,
    SUM(qty)                                       AS returned_qty,
    SUM(CASE WHEN restock = 0 THEN qty ELSE 0 END) AS scrapped_qty,
    SUM(refund_rub)                                AS refund_rub,
    SUM(fee_refund_rub)                            AS fee_refund_rub
  FROM return_items
  GROUP BY sale_item_id
) rt ON rt.sale_item_id = si.id
WHERE s.sold_at BETWEEN :from AND :to
ORDER BY s.sold_at, si.id;
