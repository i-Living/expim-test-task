PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS marketplaces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  marketplace_id INTEGER NOT NULL REFERENCES marketplaces(id),
  external_sku TEXT NOT NULL,
  external_product_id TEXT,
  UNIQUE (marketplace_id, external_sku)
);

CREATE TABLE IF NOT EXISTS receipts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  external_doc_id TEXT NOT NULL,
  doc_number TEXT,
  received_at TEXT NOT NULL,
  UNIQUE (source, external_doc_id)
);

CREATE TABLE IF NOT EXISTS receipt_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt_id INTEGER NOT NULL REFERENCES receipts(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_cost_rub INTEGER NOT NULL CHECK (unit_cost_rub >= 0)
);

CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  external_doc_id TEXT NOT NULL,
  doc_number TEXT,
  marketplace_id INTEGER NOT NULL REFERENCES marketplaces(id),
  sold_at TEXT NOT NULL,
  UNIQUE (source, external_doc_id)
);

CREATE TABLE IF NOT EXISTS sale_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price_rub INTEGER NOT NULL CHECK (unit_price_rub >= 0),
  shortfall_qty INTEGER NOT NULL DEFAULT 0 CHECK (shortfall_qty >= 0)
);

CREATE TABLE IF NOT EXISTS sale_item_allocations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_item_id INTEGER NOT NULL REFERENCES sale_items(id) ON DELETE CASCADE,
  receipt_item_id INTEGER NOT NULL REFERENCES receipt_items(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_cost_rub INTEGER NOT NULL CHECK (unit_cost_rub >= 0),
  UNIQUE (sale_item_id, receipt_item_id)
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  external_doc_id TEXT NOT NULL,
  marketplace_id INTEGER NOT NULL REFERENCES marketplaces(id),
  product_id INTEGER REFERENCES products(id),
  sale_item_id INTEGER REFERENCES sale_items(id),
  kind TEXT NOT NULL CHECK (kind IN ('commission', 'logistics', 'advertising', 'other')),
  amount_rub INTEGER NOT NULL CHECK (amount_rub >= 0),
  period_from TEXT,
  period_to TEXT,
  UNIQUE (source, external_doc_id)
);

CREATE TABLE IF NOT EXISTS returns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  external_doc_id TEXT NOT NULL,
  marketplace_id INTEGER NOT NULL REFERENCES marketplaces(id),
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  returned_at TEXT NOT NULL,
  UNIQUE (source, external_doc_id)
);

CREATE TABLE IF NOT EXISTS return_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  return_id INTEGER NOT NULL REFERENCES returns(id) ON DELETE CASCADE,
  sale_item_id INTEGER NOT NULL REFERENCES sale_items(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  refund_rub INTEGER NOT NULL CHECK (refund_rub >= 0),
  fee_refund_rub INTEGER NOT NULL CHECK (fee_refund_rub >= 0),
  restock INTEGER NOT NULL CHECK (restock IN (0, 1))
);

CREATE TABLE IF NOT EXISTS return_item_lots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  return_item_id INTEGER NOT NULL REFERENCES return_items(id) ON DELETE CASCADE,
  receipt_item_id INTEGER NOT NULL REFERENCES receipt_items(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  UNIQUE (return_item_id, receipt_item_id)
);

CREATE TABLE IF NOT EXISTS financial_operations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  external_doc_id TEXT NOT NULL,
  marketplace_id INTEGER NOT NULL REFERENCES marketplaces(id),
  op_type TEXT NOT NULL,
  amount_rub INTEGER NOT NULL,
  occurred_at TEXT NOT NULL,
  payload_json TEXT,
  UNIQUE (source, external_doc_id)
);

CREATE TABLE IF NOT EXISTS import_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  kind TEXT NOT NULL,
  period_from TEXT,
  period_to TEXT,
  fetched_at TEXT NOT NULL,
  rows_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok',
  checksum TEXT
);

CREATE TABLE IF NOT EXISTS raw_payloads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id INTEGER REFERENCES import_batches(id),
  source TEXT NOT NULL,
  kind TEXT NOT NULL,
  external_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  UNIQUE (source, kind, external_id)
);

CREATE INDEX IF NOT EXISTS idx_listings_product_id ON listings (product_id);
CREATE INDEX IF NOT EXISTS idx_receipt_items_receipt_id ON receipt_items (receipt_id);
CREATE INDEX IF NOT EXISTS idx_receipt_items_product_id ON receipt_items (product_id);
CREATE INDEX IF NOT EXISTS idx_sales_sold_at ON sales (sold_at);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id ON sale_items (sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_product_id ON sale_items (product_id);
CREATE INDEX IF NOT EXISTS idx_alloc_sale_item_id ON sale_item_allocations (sale_item_id);
CREATE INDEX IF NOT EXISTS idx_alloc_receipt_item_id ON sale_item_allocations (receipt_item_id);
CREATE INDEX IF NOT EXISTS idx_expenses_sale_item_id ON expenses (sale_item_id);
CREATE INDEX IF NOT EXISTS idx_returns_sale_id ON returns (sale_id);
CREATE INDEX IF NOT EXISTS idx_return_items_sale_item_id ON return_items (sale_item_id);
