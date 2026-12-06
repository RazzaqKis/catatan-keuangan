import cors from "cors";
import express from "express";
import pool from "./config/db.js";
import apiRouter from "./routes/api.js";

const app = express();
const port = Number(process.env.PORT || 5000);
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:3000,http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin tidak diizinkan oleh kebijakan CORS."));
    },
  }),
);
app.use(express.json({ limit: "10kb" }));
app.use("/api", apiRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Endpoint tidak ditemukan." });
});

app.use((error, _req, res, _next) => {
  console.error("Kesalahan API:", error);
  if (res.headersSent) return;

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Body JSON tidak valid." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "Ukuran body melebihi batas 10 KB." });
  }
  if (error.message === "Origin tidak diizinkan oleh kebijakan CORS.") {
    return res.status(403).json({ error: error.message });
  }
  if (error.code === "23503" || error.code === "22P02" || error.code === "22007") {
    return res.status(400).json({ error: "Data transaksi tidak valid." });
  }
  return res.status(500).json({ error: "Terjadi kesalahan pada server." });
});

const start = async () => {
  try {
    await pool.query("SELECT 1");
    await pool.query(`
      CREATE TABLE IF NOT EXISTS budgets (
        id SERIAL PRIMARY KEY,
        category_id INT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
        month DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
        amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (category_id, month)
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS wallets (
        id SERIAL PRIMARY KEY,
        name VARCHAR(80) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS wallets_name_lower_unique_idx
      ON wallets (LOWER(name))
    `);
    await pool.query(`
      INSERT INTO wallets (name)
      SELECT 'Dompet Utama'
      WHERE NOT EXISTS (
        SELECT 1 FROM wallets WHERE LOWER(name) = LOWER('Dompet Utama')
      )
    `);
    await pool.query(`
      ALTER TABLE transactions
      ADD COLUMN IF NOT EXISTS wallet_id INT REFERENCES wallets(id) ON DELETE RESTRICT
    `);
    await pool.query(`
      UPDATE transactions
      SET wallet_id = (SELECT id FROM wallets ORDER BY id LIMIT 1)
      WHERE wallet_id IS NULL
    `);
    await pool.query("ALTER TABLE transactions ALTER COLUMN wallet_id SET NOT NULL");
    await pool.query(`
      CREATE INDEX IF NOT EXISTS transactions_wallet_id_idx ON transactions (wallet_id)
    `);
    app.listen(port, () => {
      console.log(`API berjalan pada port ${port}.`);
    });
  } catch (error) {
    console.error("Gagal terhubung ke PostgreSQL saat startup:", error);
    await pool.end();
    process.exitCode = 1;
  }
};

start();

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await pool.end();
    process.exit(0);
  });
}