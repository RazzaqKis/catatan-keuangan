import pool from "../config/db.js";

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function exportReport(req, res, next) {
  try {
    const { from, to } = req.query;
    if (!isValidDate(from) || !isValidDate(to)) {
      return res.status(400).json({
        error: "Parameter from dan to wajib berupa tanggal valid dengan format YYYY-MM-DD.",
      });
    }
    if (from > to) {
      return res.status(400).json({ error: "Tanggal from tidak boleh setelah tanggal to." });
    }

    const [summaryResult, categoryResult, transactionResult] = await Promise.all([
      pool.query(
        `SELECT
           COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
           COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expense
         FROM transactions
         WHERE date >= $1::date AND date <= $2::date`,
        [from, to],
      ),
      pool.query(
        `SELECT c.id AS category_id, c.name AS category, t.wallet_id, w.name AS wallet, t.type,
                COALESCE(SUM(t.amount), 0)::float8 AS amount,
                COUNT(t.id)::int AS transaction_count
         FROM transactions t
         JOIN categories c ON c.id = t.category_id
         JOIN wallets w ON w.id = t.wallet_id
         WHERE t.date >= $1::date AND t.date <= $2::date
         GROUP BY c.id, c.name, t.wallet_id, w.name, t.type
         ORDER BY t.type, amount DESC, c.name`,
        [from, to],
      ),
      pool.query(
        `SELECT t.id, t.date::text AS date, t.description,
                t.type, t.amount::float8 AS amount,
                c.id AS category_id, c.name AS category,
                t.wallet_id, w.name AS wallet
         FROM transactions t
         LEFT JOIN categories c ON c.id = t.category_id
         JOIN wallets w ON w.id = t.wallet_id
         WHERE t.date >= $1::date AND t.date <= $2::date
         ORDER BY t.date ASC, t.created_at ASC, t.id ASC`,
        [from, to],
      ),
    ]);

    const income = Number(summaryResult.rows[0].income);
    const expense = Number(summaryResult.rows[0].expense);
    return res.json({
      from,
      to,
      summary: {
        income,
        expense,
        balance: income - expense,
        transactionCount: transactionResult.rowCount,
      },
      categories: categoryResult.rows.map((row) => ({
        category_id: Number(row.category_id),
        category: row.category,
        wallet_id: Number(row.wallet_id),
        wallet: row.wallet,
        type: row.type,
        amount: Number(row.amount),
        transactionCount: row.transaction_count,
      })),
      transactions: transactionResult.rows.map((row) => ({
        ...row,
        id: Number(row.id),
        category_id: row.category_id === null ? null : Number(row.category_id),
        wallet_id: Number(row.wallet_id),
        amount: Number(row.amount),
      })),
    });
  } catch (error) {
    return next(error);
  }
}
