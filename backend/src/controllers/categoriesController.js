import pool from "../config/db.js";

export async function listCategories(req, res, next) {
  try {
    const { type } = req.query;
    if (type !== undefined && !["income", "expense"].includes(type)) {
      return res.status(400).json({ error: "Parameter type harus income atau expense." });
    }

    const result = await pool.query(
      `SELECT id, name, type
       FROM categories
       WHERE ($1::text IS NULL OR type = $1)
       ORDER BY type, name, id`,
      [type ?? null],
    );

    return res.json({ data: result.rows });
  } catch (error) {
    return next(error);
  }
}
