import pool from "../config/db.js";

const periodLabels = {
  week: "Minggu",
  month: "Bulan",
  "6months": "6 Bulan",
};

export async function getDashboard(req, res, next) {
  try {
    const period = req.query.period ?? "month";
    if (!Object.hasOwn(periodLabels, period)) {
      return res.status(400).json({ error: "period harus week, month, atau 6months." });
    }

    const [summaryResult, categoryResult, chartResult] = await Promise.all([
      pool.query(
        `SELECT
           COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
           COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expense
         FROM transactions
         WHERE date >= date_trunc('month', CURRENT_DATE)::date
           AND date < (date_trunc('month', CURRENT_DATE) + interval '1 month')::date`,
      ),
      pool.query(
        `SELECT c.id, c.name, COALESCE(SUM(t.amount), 0)::float8 AS amount
         FROM categories c
         LEFT JOIN transactions t
           ON t.category_id = c.id
           AND t.type = 'expense'
           AND t.date >= date_trunc('month', CURRENT_DATE)::date
           AND t.date < (date_trunc('month', CURRENT_DATE) + interval '1 month')::date
         WHERE c.type = 'expense'
         GROUP BY c.id, c.name
         ORDER BY amount DESC, c.name`,
      ),
      pool.query(
        `WITH buckets AS (
           SELECT
             CASE
               WHEN $1 = 'week' THEN date_trunc('day', day)::date
               WHEN $1 = 'month' THEN date_trunc('month', day)::date + (floor((extract(day FROM day) - 1) / 5)::int * 5)
               ELSE date_trunc('month', day)::date
             END AS bucket,
             CASE WHEN $1 = 'week' THEN
                    CASE extract(isodow FROM day)::int
                      WHEN 1 THEN 'Sen' WHEN 2 THEN 'Sel' WHEN 3 THEN 'Rab'
                      WHEN 4 THEN 'Kam' WHEN 5 THEN 'Jum' WHEN 6 THEN 'Sab'
                      ELSE 'Min'
                    END
                  WHEN $1 = 'month' THEN
                    (floor((extract(day FROM day) - 1) / 5)::int * 5 + 1)::text
                    || '–' ||
                    LEAST(floor((extract(day FROM day) - 1) / 5)::int * 5 + 5,
                      extract(day FROM (date_trunc('month', day) + interval '1 month - 1 day')))::int::text
                  ELSE CASE extract(month FROM day)::int
                    WHEN 1 THEN 'Jan' WHEN 2 THEN 'Feb' WHEN 3 THEN 'Mar'
                    WHEN 4 THEN 'Apr' WHEN 5 THEN 'Mei' WHEN 6 THEN 'Jun'
                    WHEN 7 THEN 'Jul' WHEN 8 THEN 'Agu' WHEN 9 THEN 'Sep'
                    WHEN 10 THEN 'Okt' WHEN 11 THEN 'Nov' ELSE 'Des'
                  END
             END AS label
           FROM generate_series(
             CASE WHEN $1 = 'week' THEN CURRENT_DATE - 6
                  WHEN $1 = 'month' THEN date_trunc('month', CURRENT_DATE)::date
                  ELSE (date_trunc('month', CURRENT_DATE) - interval '5 months')::date
             END,
             CURRENT_DATE,
             interval '1 day'
           ) AS days(day)
         ),
         grouped AS (
           SELECT
             CASE
               WHEN $1 = 'week' THEN date_trunc('day', t.date)::date
               WHEN $1 = 'month' THEN date_trunc('month', t.date)::date + (floor((extract(day FROM t.date) - 1) / 5)::int * 5)
               ELSE date_trunc('month', t.date)::date
             END AS bucket,
             COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'income'), 0)::float8 AS income,
             COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'expense'), 0)::float8 AS expense
           FROM transactions t
           WHERE t.date >= CASE WHEN $1 = 'week' THEN CURRENT_DATE - 6
                                WHEN $1 = 'month' THEN date_trunc('month', CURRENT_DATE)::date
                                ELSE (date_trunc('month', CURRENT_DATE) - interval '5 months')::date
                           END
             AND t.date <= CURRENT_DATE
           GROUP BY bucket
         )
         SELECT b.bucket, b.label,
                COALESCE(g.income, 0)::float8 AS income,
                COALESCE(g.expense, 0)::float8 AS expense
         FROM buckets b
         LEFT JOIN grouped g ON g.bucket = b.bucket
         GROUP BY b.bucket, b.label, g.income, g.expense
         ORDER BY b.bucket`,
        [period],
      ),
    ]);

    const income = Number(summaryResult.rows[0].income);
    const expense = Number(summaryResult.rows[0].expense);
    const expenseCategories = categoryResult.rows.map((category) => ({
      ...category,
      id: Number(category.id),
      amount: Number(category.amount),
      percentage: expense ? Math.round((Number(category.amount) / expense) * 100) : 0,
    }));

    return res.json({
      data: {
        period: periodLabels[period],
        summary: {
          income,
          expense,
          balance: income - expense,
          savingsRate: income ? Math.round(((income - expense) / income) * 100) : 0,
        },
        expenseCategories,
        cashflow: chartResult.rows.map((row) => ({
          date: row.label.trim(),
          income: Number(row.income),
          expense: Number(row.expense),
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
}
