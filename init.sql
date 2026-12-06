CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    type VARCHAR(10) CHECK (type IN ('income', 'expense')) NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
    id SERIAL PRIMARY KEY,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(12, 2) CHECK (amount > 0) NOT NULL,
    type VARCHAR(10) CHECK (type IN ('income', 'expense')) NOT NULL,
    category_id INT REFERENCES categories(id) ON DELETE SET NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wallets (
    id SERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS wallets_name_lower_unique_idx
    ON wallets (LOWER(name));

INSERT INTO wallets (name)
SELECT 'Dompet Utama'
WHERE NOT EXISTS (
    SELECT 1 FROM wallets WHERE LOWER(name) = LOWER('Dompet Utama')
);

ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS wallet_id INT REFERENCES wallets(id) ON DELETE RESTRICT;

UPDATE transactions
SET wallet_id = (SELECT id FROM wallets ORDER BY id LIMIT 1)
WHERE wallet_id IS NULL;

ALTER TABLE transactions
    ALTER COLUMN wallet_id SET NOT NULL;

CREATE TABLE IF NOT EXISTS budgets (
    id SERIAL PRIMARY KEY,
    category_id INT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    month DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (category_id, month)
);

-- Data Kategori Awal
INSERT INTO categories (name, type)
SELECT seed.name, seed.type
FROM (VALUES
    ('Gaji', 'income'),
    ('Penjualan', 'income'),
    ('Lain-lain (Pemasukan)', 'income'),
    ('Makanan & Minuman', 'expense'),
    ('Transportasi', 'expense'),
    ('Bahan Baku / Operasional', 'expense'),
    ('Belanja / Pribadi', 'expense')
) AS seed(name, type)
WHERE NOT EXISTS (
    SELECT 1
    FROM categories existing
    WHERE existing.name = seed.name AND existing.type = seed.type
);

CREATE INDEX IF NOT EXISTS transactions_date_idx ON transactions (date DESC);
CREATE INDEX IF NOT EXISTS transactions_category_id_idx ON transactions (category_id);
CREATE INDEX IF NOT EXISTS transactions_wallet_id_idx ON transactions (wallet_id);
CREATE INDEX IF NOT EXISTS budgets_month_idx ON budgets (month);