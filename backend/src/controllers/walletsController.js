import pool from "../config/db.js";

function parseWalletId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

function validateWalletName(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= 80
  );
}

const walletBalanceQuery = `
  SELECT w.id, w.name, w.created_at,
         COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'income'), 0)::float8 AS income,
         COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'expense'), 0)::float8 AS expense,
         COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'income'), 0)::float8
           - COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'expense'), 0)::float8 AS balance,
         COUNT(t.id)::int AS "transactionCount"
  FROM wallets w
  LEFT JOIN transactions t ON t.wallet_id = w.id
`;

export async function listWallets(_req, res, next) {
  try {
    const result = await pool.query(
      `${walletBalanceQuery}
       GROUP BY w.id, w.name
       ORDER BY w.created_at, w.id`,
    );
    return res.json({
      data: result.rows.map((wallet) => ({
        ...wallet,
        id: Number(wallet.id),
        income: Number(wallet.income),
        expense: Number(wallet.expense),
        balance: Number(wallet.balance),
        transactionCount: Number(wallet.transactionCount),
      })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function createWallet(req, res, next) {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ error: "Body harus berupa objek JSON." });
    }
    if (!validateWalletName(req.body.name)) {
      return res.status(400).json({ error: "Nama dompet wajib diisi dan maksimal 80 karakter." });
    }

    const result = await pool.query(
      `INSERT INTO wallets (name)
       VALUES ($1)
       RETURNING id, name, created_at`,
      [req.body.name.trim()],
    );
    return res.status(201).json({
      data: {
        ...result.rows[0],
        id: Number(result.rows[0].id),
        income: 0,
        expense: 0,
        balance: 0,
        transactionCount: 0,
      },
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "Nama dompet tersebut sudah digunakan." });
    }
    return next(error);
  }
}

export async function renameWallet(req, res, next) {
  try {
    const id = parseWalletId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "ID dompet tidak valid." });
    }
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ error: "Body harus berupa objek JSON." });
    }
    if (!validateWalletName(req.body.name)) {
      return res.status(400).json({ error: "Nama dompet wajib diisi dan maksimal 80 karakter." });
    }

    const result = await pool.query(
      `UPDATE wallets SET name = $2
       WHERE id = $1
       RETURNING id, name, created_at`,
      [id, req.body.name.trim()],
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Dompet tidak ditemukan." });
    }
    return res.json({ data: { ...result.rows[0], id: Number(result.rows[0].id) } });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "Nama dompet tersebut sudah digunakan." });
    }
    return next(error);
  }
}

export async function deleteWallet(req, res, next) {
  try {
    const id = parseWalletId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "ID dompet tidak valid." });
    }

    const walletResult = await pool.query("SELECT id FROM wallets WHERE id = $1", [id]);
    if (walletResult.rowCount === 0) {
      return res.status(404).json({ error: "Dompet tidak ditemukan." });
    }

    const walletsResult = await pool.query("SELECT COUNT(*)::int AS total FROM wallets");
    if (Number(walletsResult.rows[0].total) <= 1) {
      return res.status(409).json({ error: "Minimal harus ada satu dompet." });
    }

    const result = await pool.query("DELETE FROM wallets WHERE id = $1 RETURNING id", [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Dompet tidak ditemukan." });
    }
    return res.status(204).end();
  } catch (error) {
    if (error.code === "23503") {
      return res.status(409).json({
        error: "Dompet tidak dapat dihapus karena masih memiliki transaksi.",
      });
    }
    return next(error);
  }
}
