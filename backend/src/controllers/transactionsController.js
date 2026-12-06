import pool from "../config/db.js";

const transactionFields = `t.id, t.date::text AS date, t.amount::float8 AS amount,
  t.type, t.category_id, c.name AS category, t.wallet_id, w.name AS wallet,
  t.description, t.created_at`;

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function parseInteger(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(String(value))) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed <= maximum ? parsed : null;
}

export async function listTransactions(req, res, next) {
  try {
    const limit = parseInteger(req.query.limit, 20, 100);
    const offset = parseInteger(req.query.offset, 0, Number.MAX_SAFE_INTEGER);
    const {
      type,
      search,
      from,
      to,
      category_id: categoryId,
      wallet_id: walletId,
    } = req.query;

    if (limit === null || limit < 1) {
      return res.status(400).json({ error: "limit harus berupa angka antara 1 dan 100." });
    }
    if (offset === null) {
      return res.status(400).json({ error: "offset harus berupa bilangan bulat non-negatif." });
    }
    if (type !== undefined && !["income", "expense"].includes(type)) {
      return res.status(400).json({ error: "Parameter type harus income atau expense." });
    }
    if (
      categoryId !== undefined &&
      (!/^[1-9]\d*$/.test(String(categoryId)) ||
        !Number.isSafeInteger(Number(categoryId)))
    ) {
      return res.status(400).json({ error: "category_id harus berupa ID kategori yang valid." });
    }
    if (
      walletId !== undefined &&
      (!/^[1-9]\d*$/.test(String(walletId)) ||
        !Number.isSafeInteger(Number(walletId)))
    ) {
      return res.status(400).json({ error: "wallet_id harus berupa ID dompet yang valid." });
    }
    if (search !== undefined && (typeof search !== "string" || search.length > 100)) {
      return res.status(400).json({ error: "search maksimal 100 karakter." });
    }
    if (from !== undefined && !isValidDate(from)) {
      return res.status(400).json({ error: "Parameter from harus berupa tanggal YYYY-MM-DD yang valid." });
    }
    if (to !== undefined && !isValidDate(to)) {
      return res.status(400).json({ error: "Parameter to harus berupa tanggal YYYY-MM-DD yang valid." });
    }
    if (from && to && from > to) {
      return res.status(400).json({ error: "Tanggal from tidak boleh setelah tanggal to." });
    }

    const filters = [];
    const values = [];
    const addFilter = (sql, value) => {
      values.push(value);
      filters.push(sql(`$${values.length}`));
    };

    if (type) addFilter((placeholder) => `t.type = ${placeholder}`, type);
    if (categoryId) {
      addFilter((placeholder) => `t.category_id = ${placeholder}`, Number(categoryId));
    }
    if (walletId) {
      addFilter((placeholder) => `t.wallet_id = ${placeholder}`, Number(walletId));
    }
    if (search) {
      addFilter(
        (placeholder) => `(t.description ILIKE ${placeholder} OR c.name ILIKE ${placeholder})`,
        `%${search}%`,
      );
    }
    if (from) addFilter((placeholder) => `t.date >= ${placeholder}::date`, from);
    if (to) addFilter((placeholder) => `t.date <= ${placeholder}::date`, to);

    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       JOIN wallets w ON w.id = t.wallet_id
       ${where}`,
      values,
    );
    const result = await pool.query(
      `SELECT ${transactionFields}
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       JOIN wallets w ON w.id = t.wallet_id
       ${where}
       ORDER BY t.date DESC, t.created_at DESC, t.id DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, offset],
    );

    return res.json({
      data: result.rows,
      pagination: { limit, offset, total: countResult.rows[0].total },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createTransaction(req, res, next) {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ error: "Body harus berupa objek JSON." });
    }
    const {
      description,
      amount,
      type,
      category_id: categoryId,
      wallet_id: walletId,
      date,
    } = req.body;

    if (typeof description !== "string" || description.trim().length === 0 || description.trim().length > 500) {
      return res.status(400).json({ error: "description wajib diisi dan maksimal 500 karakter." });
    }
    if (
      (typeof amount !== "number" && typeof amount !== "string") ||
      String(amount).trim() === "" ||
      !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0 ||
      Number(amount) > 9999999999.99
    ) {
      return res.status(400).json({ error: "amount harus lebih dari 0 dan maksimal 9999999999.99." });
    }
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({ error: "type harus income atau expense." });
    }
    if (!Number.isSafeInteger(Number(categoryId)) || Number(categoryId) < 1) {
      return res.status(400).json({ error: "category_id harus berupa ID kategori yang valid." });
    }
    if (date !== undefined && !isValidDate(date)) {
      return res.status(400).json({ error: "date harus berupa tanggal YYYY-MM-DD yang valid." });
    }
    if (
      walletId !== undefined &&
      (!Number.isSafeInteger(Number(walletId)) || Number(walletId) < 1)
    ) {
      return res.status(400).json({ error: "wallet_id harus berupa ID dompet yang valid." });
    }

    const categoryResult = await pool.query(
      "SELECT id FROM categories WHERE id = $1 AND type = $2",
      [Number(categoryId), type],
    );
    if (categoryResult.rowCount === 0) {
      return res.status(400).json({ error: "Kategori tidak ditemukan atau tipenya tidak sesuai." });
    }

    if (walletId !== undefined) {
      const walletResult = await pool.query("SELECT id FROM wallets WHERE id = $1", [
        Number(walletId),
      ]);
      if (walletResult.rowCount === 0) {
        return res.status(400).json({ error: "Dompet tidak ditemukan." });
      }
    }

    const result = await pool.query(
      `INSERT INTO transactions (description, amount, type, category_id, wallet_id, date)
       VALUES ($1, $2, $3, $4,
               COALESCE($5::int, (SELECT id FROM wallets ORDER BY id LIMIT 1)),
               COALESCE($6::date, CURRENT_DATE))
       RETURNING id`,
      [
        description.trim(),
        Number(amount),
        type,
        Number(categoryId),
        walletId === undefined ? null : Number(walletId),
        date ?? null,
      ],
    );
    const transaction = await pool.query(
      `SELECT ${transactionFields}
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       JOIN wallets w ON w.id = t.wallet_id
       WHERE t.id = $1`,
      [result.rows[0].id],
    );

    return res.status(201).json({ data: transaction.rows[0] });
  } catch (error) {
    return next(error);
  }
}

export async function deleteTransaction(req, res, next) {
  try {
    const id = parseInteger(req.params.id, null, Number.MAX_SAFE_INTEGER);
    if (id === null || id < 1) {
      return res.status(400).json({ error: "ID transaksi tidak valid." });
    }

    const result = await pool.query("DELETE FROM transactions WHERE id = $1 RETURNING id", [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Transaksi tidak ditemukan." });
    }

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}
