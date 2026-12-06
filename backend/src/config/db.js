import pg from "pg";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || "user_keuangan",
  password: process.env.DB_PASSWORD || "password_rahasia",
  database: process.env.DB_NAME || "keuangan_db",
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on("error", (error) => {
  console.error("Kesalahan koneksi PostgreSQL yang tidak terduga:", error);
});

export default pool;
