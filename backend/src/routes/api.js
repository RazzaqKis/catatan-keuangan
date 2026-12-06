import { Router } from "express";
import pool from "../config/db.js";
import { listCategories } from "../controllers/categoriesController.js";
import { deleteBudget, listBudgets, upsertBudget } from "../controllers/budgetsController.js";
import { getDashboard } from "../controllers/dashboardController.js";
import { exportReport } from "../controllers/reportsController.js";
import {
  createWallet,
  deleteWallet,
  listWallets,
  renameWallet,
} from "../controllers/walletsController.js";
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
} from "../controllers/transactionsController.js";

const router = Router();

router.get("/health", async (_req, res, next) => {
  try {
    await pool.query("SELECT 1");
    return res.json({ status: "ok", database: "connected" });
  } catch (error) {
    return next(error);
  }
});

router.get("/categories", listCategories);
router.get("/wallets", listWallets);
router.post("/wallets", createWallet);
router.put("/wallets/:id", renameWallet);
router.delete("/wallets/:id", deleteWallet);
router.get("/budgets", listBudgets);
router.put("/budgets/:categoryId", upsertBudget);
router.delete("/budgets/:categoryId", deleteBudget);
router.get("/transactions", listTransactions);
router.post("/transactions", createTransaction);
router.delete("/transactions/:id", deleteTransaction);
router.get("/dashboard", getDashboard);
router.get("/reports/export", exportReport);

export default router;
