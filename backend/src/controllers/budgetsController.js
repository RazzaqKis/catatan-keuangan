import pool from "../config/db.js";

function isValidMonth(value) {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function parseCategoryId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

function isValidAmount(value) {
  return (
    (typeof value === "number" || typeof value === "string") &&
    String(value).trim() !== "" &&
    Number.isFinite(Number(value)) &&
    Number(value) > 0 &&
    Number(value) <= 9999999999.99
  );
}

export async function listBudgets(req, res, next) {
  try {
    const month = req.query.month;
    if (!isValidMonth(month)) {
      return res.status(400).json({ error: "Parameter month wajib berformat YYYY-MM." });
    }

    const result = await pool.query(
      `SELECT c.id AS category_id, c.name AS category,
              b.amount::float8 AS budget,
              COALESCE(SUM(t.amount), 0)::float8 AS spent
       FROM categories c
       LEFT JOIN budgets b
         ON b.category_id = c.id
         AND b.month = $1::date
       LEFT JOIN transactions t
         ON t.category_id = c.id
         AND t.type = 'expense'
         AND t.date >= $1::date
         AND t.date < ($1::date + interval '1 month')
       WHERE c.type = 'expense'
       GROUP BY c.id, c.name, b.amount
       ORDER BY c.name`,
      [`${month}-01`],
    );

    return res.json({
      month,
      data: result.rows.map((row) => {
        const spent = Number(row.spent);
        const budget = row.budget === null ? null : Number(row.budget);
        const ratio = budget ? spent / budget : 0;
        const percentage = budget ? Math.round(ratio * 100) : 0;
        return {
          category_id: Number(row.category_id),
          category: row.category,
          budget,
          spent,
          remaining: budget === null ? null : budget - spent,
          percentage,
          status: budget === null ? "unset" : ratio >= 1 ? "over" : ratio >= 0.8 ? "warning" : "normal",
        };
      }),
    });
  } catch (error) {
    return next(error);
  }
}

export async function upsertBudget(req, res, next) {
  try {
    const categoryId = parseCategoryId(req.params.categoryId);
    if (categoryId === null) {
      return res.status(400).json({ error: "ID kategori tidak valid." });
    }
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ error: "Body harus berupa objek JSON." });
    }

    const { month, amount } = req.body;
    if (!isValidMonth(month)) {
      return res.status(400).json({ error: "month wajib berformat YYYY-MM." });
    }
    if (!isValidAmount(amount)) {
      return res.status(400).json({ error: "amount harus lebih dari 0 dan maksimal 9999999999.99." });
    }

    const result = await pool.query(
      `INSERT INTO budgets (category_id, month, amount)
       SELECT id, $2::date, $3
       FROM categories
       WHERE id = $1 AND type = 'expense'
       ON CONFLICT (category_id, month)
       DO UPDATE SET amount = EXCLUDED.amount, updated_at = CURRENT_TIMESTAMP
       RETURNING category_id`,
      [categoryId, `${month}-01`, Number(amount)],
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Kategori pengeluaran tidak ditemukan." });
    }

    return res.json({ message: "Anggaran berhasil disimpan." });
  } catch (error) {
    return next(error);
  }
}

export async function deleteBudget(req, res, next) {
  try {
    const categoryId = parseCategoryId(req.params.categoryId);
    if (categoryId === null) {
      return res.status(400).json({ error: "ID kategori tidak valid." });
    }
    const month = req.query.month;
    if (!isValidMonth(month)) {
      return res.status(400).json({ error: "Parameter month wajib berformat YYYY-MM." });
    }

    const result = await pool.query(
      "DELETE FROM budgets WHERE category_id = $1 AND month = $2::date RETURNING category_id",
      [categoryId, `${month}-01`],
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Anggaran tidak ditemukan." });
    }

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}
