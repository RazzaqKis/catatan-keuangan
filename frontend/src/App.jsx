import { useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  Coffee,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Home,
  Menu,
  Moon,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Sun,
  TrendingUp,
  TriangleAlert,
  Utensils,
  Wallet,
  X,
} from "lucide-react";

const periodValues = { Minggu: "week", Bulan: "month", "6 Bulan": "6months" };
const categoryColors = ["#147d57", "#ed9b64", "#8eb9d1", "#d9c4a4", "#b8a4d8", "#e7b6bd"];

async function requestApi(path, options) {
  const response = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Permintaan gagal (${response.status}).`);
  }
  return response.status === 204 ? null : response.json();
}

function getCategoryStyle(category = "", type) {
  const normalized = category.toLowerCase();
  if (normalized.includes("gaji")) return { icon: Wallet, color: "bg-emerald-50 text-emerald-700" };
  if (normalized.includes("makan")) return { icon: Utensils, color: "bg-rose-50 text-rose-600" };
  if (normalized.includes("transport")) return { icon: CreditCard, color: "bg-sky-50 text-sky-700" };
  if (normalized.includes("belanja")) return { icon: ShoppingBag, color: "bg-orange-50 text-orange-600" };
  if (normalized.includes("operasional")) return { icon: CreditCard, color: "bg-violet-50 text-violet-700" };
  if (type === "income") return { icon: ArrowDownLeft, color: "bg-emerald-50 text-emerald-700" };
  return { icon: Coffee, color: "bg-amber-50 text-amber-700" };
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function localMonthString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

const formatCurrency = (amount) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const formatCompactCurrency = (amount) => {
  if (amount >= 1000000) {
    return `Rp ${(amount / 1000000).toLocaleString("id-ID", {
      maximumFractionDigits: 1,
    })} jt`;
  }
  return `Rp ${Math.round(amount / 1000).toLocaleString("id-ID")} rb`;
};

const formatDate = (date) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));

const reportDate = (date) => new Intl.DateTimeFormat("id-ID").format(new Date(`${date}T00:00:00`));

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function reportRows(report) {
  return report.transactions.map((transaction) => [
    transaction.date,
    transaction.description || "",
    transaction.type === "income" ? "Pemasukan" : "Pengeluaran",
    transaction.category || "Tanpa kategori",
    transaction.wallet,
    transaction.amount,
  ]);
}

function createCsv(report) {
  const escapeCell = (value) => {
    let text = String(value ?? "");
    if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const rows = [
    ["Laporan Keuangan KeuanganKu"],
    ["Periode", report.from, report.to],
    [],
    ["Ringkasan", "Jumlah"],
    ["Total pemasukan", report.summary.income],
    ["Total pengeluaran", report.summary.expense],
    ["Saldo", report.summary.balance],
    ["Jumlah transaksi", report.summary.transactionCount],
    [],
    ["Kategori", "Jenis", "Jumlah", "Banyak transaksi"],
    ...report.categories.map((item) => [
      item.category,
      item.type === "income" ? "Pemasukan" : "Pengeluaran",
      item.amount,
      item.transactionCount,
    ]),
    [],
    ["Tanggal", "Keterangan", "Jenis", "Kategori", "Dompet", "Jumlah (Rp)"],
    ...reportRows(report),
  ];
  return `\uFEFF${rows.map((row) => row.map(escapeCell).join(",")).join("\r\n")}`;
}

async function downloadReport(format, report) {
  const filename = `laporan-keuangan-${report.from}-sd-${report.to}`;

  if (format === "csv") {
    downloadBlob(new Blob([createCsv(report)], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
    return;
  }

  if (format === "excel") {
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "KeuanganKu";
    workbook.created = new Date();

    const summarySheet = workbook.addWorksheet("Ringkasan");
    summarySheet.columns = [
      { header: "Laporan Keuangan KeuanganKu", key: "label", width: 32 },
      { header: "Nilai", key: "value", width: 24 },
    ];
    summarySheet.addRows([
      { label: "Periode mulai", value: report.from },
      { label: "Periode akhir", value: report.to },
      { label: "Total pemasukan", value: report.summary.income },
      { label: "Total pengeluaran", value: report.summary.expense },
      { label: "Saldo", value: report.summary.balance },
      { label: "Jumlah transaksi", value: report.summary.transactionCount },
    ]);
    summarySheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    summarySheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF147D57" },
    };
    summarySheet.getColumn("value").numFmt = '"Rp" #,##0;[Red]-"Rp" #,##0';

    const categorySheet = workbook.addWorksheet("Kategori");
    categorySheet.columns = [
      { header: "Kategori", key: "category", width: 32 },
      { header: "Dompet", key: "wallet", width: 26 },
      { header: "Jenis", key: "type", width: 18 },
      { header: "Jumlah (Rp)", key: "amount", width: 20 },
      { header: "Banyak transaksi", key: "transactionCount", width: 20 },
    ];
    categorySheet.addRows(
      report.categories.map((item) => ({
        ...item,
        type: item.type === "income" ? "Pemasukan" : "Pengeluaran",
      })),
    );
    categorySheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    categorySheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF147D57" },
    };
    categorySheet.getColumn("amount").numFmt = '"Rp" #,##0;[Red]-"Rp" #,##0';

    const transactionSheet = workbook.addWorksheet("Transaksi");
    transactionSheet.columns = [
      { header: "Tanggal", key: "date", width: 16 },
      { header: "Keterangan", key: "description", width: 40 },
      { header: "Jenis", key: "type", width: 18 },
      { header: "Kategori", key: "category", width: 32 },
      { header: "Dompet", key: "wallet", width: 26 },
      { header: "Jumlah (Rp)", key: "amount", width: 20 },
    ];
    transactionSheet.addRows(
      report.transactions.map((transaction) => ({
        date: transaction.date,
        description: transaction.description || "",
        type: transaction.type === "income" ? "Pemasukan" : "Pengeluaran",
        category: transaction.category || "Tanpa kategori",
        wallet: transaction.wallet,
        amount: transaction.amount,
      })),
    );
    transactionSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    transactionSheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF147D57" },
    };
    transactionSheet.getColumn("amount").numFmt = '"Rp" #,##0;[Red]-"Rp" #,##0';

    const buffer = await workbook.xlsx.writeBuffer();
    downloadBlob(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      `${filename}.xlsx`,
    );
    return;
  }

  if (format === "pdf") {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);
    const document = new jsPDF({ orientation: "landscape" });
    document.setFontSize(18);
    document.setTextColor(21, 37, 31);
    document.text("Laporan Keuangan KeuanganKu", 14, 18);
    document.setFontSize(10);
    document.setTextColor(100, 110, 104);
    document.text(`Periode: ${reportDate(report.from)} – ${reportDate(report.to)}`, 14, 25);
    document.text(
      `Pemasukan: ${formatCurrency(report.summary.income)}   Pengeluaran: ${formatCurrency(report.summary.expense)}   Saldo: ${formatCurrency(report.summary.balance)}`,
      14,
      32,
    );

    autoTable(document, {
      startY: 39,
      head: [["Kategori", "Dompet", "Jenis", "Jumlah", "Banyak transaksi"]],
      body: report.categories.map((item) => [
        item.category,
        item.wallet,
        item.type === "income" ? "Pemasukan" : "Pengeluaran",
        formatCurrency(item.amount),
        item.transactionCount,
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [20, 125, 87] },
    });

    autoTable(document, {
      startY: document.lastAutoTable.finalY + 8,
      head: [["Tanggal", "Keterangan", "Jenis", "Kategori", "Dompet", "Jumlah"]],
      body: reportRows(report).map(([date, description, type, category, wallet, amount]) => [
        reportDate(date),
        description,
        type,
        category,
        wallet,
        formatCurrency(amount),
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [20, 125, 87] },
      columnStyles: { 1: { cellWidth: 65 }, 3: { cellWidth: 38 }, 4: { cellWidth: 32 } },
    });
    document.save(`${filename}.pdf`);
    return;
  }

  throw new Error("Format laporan tidak dikenal.");
}

function Sidebar({ mobileOpen, onClose, activePage, onNavigate }) {
  const navItems = [
    { label: "Dashboard", icon: Home },
    { label: "Transaksi", icon: CreditCard },
    { label: "Laporan", icon: TrendingUp },
  ];

  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Tutup menu"
          className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`desktop-sidebar fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col overflow-y-auto overscroll-contain border-r border-stone-100 bg-white px-5 py-6 transition-transform lg:fixed lg:top-0 lg:h-screen lg:min-h-0 lg:shrink-0 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <a href="/" className="mb-10 flex items-center gap-3 px-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest text-white">
            <Wallet size={21} strokeWidth={2.2} />
          </span>
          <span>
            <span className="block text-[17px] font-bold tracking-tight text-ink">
              Keuangan<span className="text-forest">Ku</span>
            </span>
            <span className="text-xs text-muted">Atur uang, atur masa depan</span>
          </span>
        </a>

        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400">
          Menu utama
        </p>
        <nav className="space-y-1">
          {navItems.map(({ label, icon: Icon }) => (
            <button
              aria-current={activePage === label ? "page" : undefined}
              key={label}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                activePage === label
                  ? "bg-mint text-forest"
                  : "text-stone-500 hover:bg-stone-50 hover:text-ink"
              }`}
              onClick={() => onNavigate(label)}
              type="button"
            >
              <Icon size={18} />
              {label}
              {label === "Transaksi" && (
                <span className="ml-auto rounded-full bg-stone-100 px-2 py-0.5 text-[10px] text-stone-500">
                  Baru
                </span>
              )}
            </button>
          ))}
        </nav>

        <p className="mb-3 mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400">
          Preferensi
        </p>
        <nav className="space-y-1">
          <button
            aria-current={activePage === "Pengaturan" ? "page" : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activePage === "Pengaturan"
                ? "bg-mint text-forest"
                : "text-stone-500 hover:bg-stone-50 hover:text-ink"
            }`}
            onClick={() => onNavigate("Pengaturan")}
            type="button"
          >
            <Settings size={18} />
            Pengaturan
          </button>
          <button
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-stone-500 transition hover:bg-stone-50 hover:text-ink"
            onClick={() => onNavigate("Pengaturan")}
            type="button"
          >
            <CircleHelp size={18} />
            Pusat bantuan
          </button>
        </nav>

        <div className="mt-auto rounded-2xl bg-[#f2f7f3] p-4">
          <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white text-forest shadow-sm">
            <Sparkles size={17} />
          </div>
          <p className="text-sm font-semibold text-ink">Keuangan lebih sehat</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Sisihkan sebagian pemasukanmu untuk dana darurat.
          </p>
          <button className="mt-3 text-xs font-semibold text-forest hover:text-emerald-800">
            Pelajari tips <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="mt-5 flex items-center gap-3 border-t border-stone-100 px-2 pt-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f3e8dc] text-xs font-bold text-[#8b6042]">
            AN
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">Alya Nabila</p>
            <p className="text-xs text-muted">Akun pribadi</p>
          </div>
          <MoreHorizontal size={19} className="text-stone-400" />
        </div>
      </aside>
    </>
  );
}

function SummaryCard({ title, amount, detail, icon: Icon, tone, isPercent }) {
  return (
    <article className="rounded-2xl border border-stone-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted">{title}</p>
          <p className="mt-3 text-[22px] font-bold tracking-tight text-ink sm:text-[26px]">
            {isPercent ? `${amount}%` : formatCurrency(amount)}
          </p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
          <Icon size={19} />
        </span>
      </div>
      <div className="mt-4 flex items-center gap-1.5 text-xs">
        <span className="text-muted">{detail}</span>
      </div>
    </article>
  );
}

function CashflowChart({ data }) {
  const width = 700;
  const height = 260;
  const left = 72;
  const right = 12;
  const top = 14;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const largestValue = data.length
    ? Math.max(...data.flatMap(({ income, expense }) => [income, expense]))
    : 0;
  const maxValue = Math.ceil(largestValue / 1000000) * 1000000 || 1000000;
  const x = (index) => left + (data.length > 1 ? (index / (data.length - 1)) * plotWidth : plotWidth / 2);
  const y = (value) => top + plotHeight - (value / maxValue) * plotHeight;
  const linePath = (key) =>
    data
      .map((item, index) => `${index === 0 ? "M" : "L"} ${x(index)} ${y(item[key])}`)
      .join(" ");
  const areaPath = (key) =>
    `${linePath(key)} L ${x(data.length - 1)} ${top + plotHeight} L ${x(0)} ${top + plotHeight} Z`;
  const ticks = Array.from({ length: 5 }, (_, index) => (maxValue * index) / 4);

  return (
    <svg
      aria-label="Grafik arus kas: pemasukan dan pengeluaran"
      className="h-full w-full"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        <linearGradient id="incomeFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#147d57" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#147d57" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="expenseFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#b9daca" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#b9daca" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            stroke="#eef1ee"
            strokeDasharray="3 5"
            x1={left}
            x2={width - right}
            y1={y(tick)}
            y2={y(tick)}
          />
          <text
            fill="#98a19b"
            fontSize="10"
            textAnchor="end"
            x={left - 9}
            y={y(tick) + 3}
          >
            {formatCompactCurrency(tick)}
          </text>
        </g>
      ))}
      {data.length > 0 && (
        <>
          <path d={areaPath("expense")} fill="url(#expenseFill)" />
          <path d={areaPath("income")} fill="url(#incomeFill)" />
          <path d={linePath("expense")} fill="none" stroke="#a8cdb7" strokeWidth="2.5" />
          <path d={linePath("income")} fill="none" stroke="#147d57" strokeWidth="2.5" />
        </>
      )}
      {data.map((item, index) => (
        <g key={item.date}>
          <circle cx={x(index)} cy={y(item.income)} fill="#147d57" r="3.5" stroke="white" strokeWidth="2">
            <title>{`${item.date} · Pemasukan: ${formatCurrency(item.income)}`}</title>
          </circle>
          <circle cx={x(index)} cy={y(item.expense)} fill="#a8cdb7" r="3.5" stroke="white" strokeWidth="2">
            <title>{`${item.date} · Pengeluaran: ${formatCurrency(item.expense)}`}</title>
          </circle>
          <text
            fill="#98a19b"
            fontSize="11"
            textAnchor="middle"
            x={x(index)}
            y={height - 8}
          >
            {item.date}
          </text>
        </g>
      ))}
    </svg>
  );
}

function TransactionModal({ categories, wallets, onClose, onAdd }) {
  const [form, setForm] = useState({
    description: "",
    category_id: categories.find((category) => category.type === "expense")?.id ?? "",
    wallet_id: wallets[0]?.id ?? "",
    type: "expense",
    amount: "",
    date: localDateString(),
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const availableCategories = categories.filter((category) => category.type === form.type);

  const submit = async (event) => {
    event.preventDefault();
    const amount = Number(form.amount);
    if (
      !form.description.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !form.category_id ||
      !form.wallet_id
    ) {
      setError("Isi deskripsi, dompet, kategori, dan nominal yang valid terlebih dahulu.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onAdd({
        description: form.description.trim(),
        amount,
        type: form.type,
        category_id: Number(form.category_id),
        wallet_id: Number(form.wallet_id),
        date: form.date,
      });
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="modal-title"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        role="dialog"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 id="modal-title" className="text-lg font-bold text-ink">
              Tambah transaksi
            </h2>
            <p className="mt-1 text-sm text-muted">
              Catat pemasukan atau pengeluaran baru.
            </p>
          </div>
          <button
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-ink"
            onClick={onClose}
            type="button"
          >
            <X size={19} />
          </button>
        </div>
        <form className="space-y-4" onSubmit={submit}>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-1">
            {[
              { value: "expense", label: "Pengeluaran" },
              { value: "income", label: "Pemasukan" },
            ].map((option) => (
              <button
                key={option.value}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  form.type === option.value
                    ? "bg-white text-ink shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    type: option.value,
                    category_id:
                      categories.find((category) => category.type === option.value)?.id ?? "",
                  }))
                }
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
          <label className="block text-sm font-medium text-ink">
            Deskripsi
            <input
              autoFocus
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-stone-400 focus:border-forest focus:ring-2 focus:ring-forest/10"
              onChange={(event) =>
                setForm((current) => ({ ...current, description: event.target.value }))
              }
              placeholder="Contoh: Belanja mingguan"
              value={form.description}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-ink">
              Nominal (Rp)
              <input
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10"
                min="1"
                onChange={(event) =>
                  setForm((current) => ({ ...current, amount: event.target.value }))
                }
                placeholder="0"
                type="number"
                value={form.amount}
              />
            </label>
            <label className="block text-sm font-medium text-ink">
              Tanggal
              <input
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10"
                onChange={(event) =>
                  setForm((current) => ({ ...current, date: event.target.value }))
                }
                required
                type="date"
                value={form.date}
              />
            </label>
          </div>
          <label className="block text-sm font-medium text-ink">
            Kategori
            <select
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10"
              onChange={(event) =>
                setForm((current) => ({ ...current, category_id: event.target.value }))
              }
              value={form.category_id}
            >
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-ink">
            Dompet / akun
            <select
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10"
              onChange={(event) =>
                setForm((current) => ({ ...current, wallet_id: event.target.value }))
              }
              required
              value={form.wallet_id}
            >
              {wallets.map((wallet) => (
                <option key={wallet.id} value={wallet.id}>
                  {wallet.name}
                </option>
              ))}
            </select>
          </label>
          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
          <button
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-forest py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
            disabled={saving || availableCategories.length === 0 || wallets.length === 0}
            type="submit"
          >
            <Plus size={17} />
            {saving ? "Menyimpan..." : "Simpan transaksi"}
          </button>
          <p className="text-center text-[11px] leading-4 text-muted">
            Transaksi akan disimpan ke database KeuanganKu.
          </p>
        </form>
      </section>
    </div>
  );
}

function BudgetModal({ budget, categories, month, onClose, onSave, onDelete }) {
  const [categoryId, setCategoryId] = useState(
    String(budget?.category_id ?? categories[0]?.id ?? ""),
  );
  const [amount, setAmount] = useState(budget?.budget ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const parsedAmount = Number(amount);
    if (!categoryId || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Pilih kategori dan masukkan batas anggaran yang valid.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave(Number(categoryId), { month, amount: parsedAmount });
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const removeBudget = async () => {
    if (!budget || !confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onDelete(budget.category_id);
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="budget-modal-title"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        role="dialog"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 id="budget-modal-title" className="text-lg font-bold text-ink">
              {budget ? "Ubah anggaran" : "Tambah anggaran"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              Tetapkan batas pengeluaran untuk {month}.
            </p>
          </div>
          <button
            aria-label="Tutup dialog anggaran"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-ink"
            onClick={onClose}
            type="button"
          >
            <X size={19} />
          </button>
        </div>
        <form className="space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium text-ink">
            Kategori pengeluaran
            <select
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10"
              onChange={(event) => setCategoryId(event.target.value)}
              value={categoryId}
            >
              {categories
                .filter((category) => category.type === "expense")
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-ink">
            Batas anggaran (Rp)
            <input
              autoFocus
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10"
              min="1"
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Contoh: 1500000"
              required
              step="1"
              type="number"
              value={amount}
            />
          </label>
          {error && (
            <p className="text-xs font-medium text-rose-600" role="alert">
              {error}
            </p>
          )}
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={saving || categories.filter((category) => category.type === "expense").length === 0}
            type="submit"
          >
            <Plus size={17} />
            {saving ? "Menyimpan..." : "Simpan anggaran"}
          </button>
          {budget && (
            <button
              className="w-full rounded-xl border border-rose-200 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
              disabled={saving}
              onClick={removeBudget}
              type="button"
            >
              {confirmDelete ? "Klik lagi untuk hapus anggaran" : "Hapus anggaran"}
            </button>
          )}
        </form>
      </section>
    </div>
  );
}

function WalletModal({ wallet, walletCount, onClose, onSave, onDelete }) {
  const [name, setName] = useState(wallet?.name ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim() || name.trim().length > 80) {
      setError("Nama dompet wajib diisi dan maksimal 80 karakter.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave(wallet?.id, name.trim());
      onClose();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const removeWallet = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onDelete(wallet.id);
      onClose();
    } catch (deleteError) {
      setError(deleteError.message);
      setConfirmDelete(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        aria-labelledby="wallet-modal-title"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        role="dialog"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 id="wallet-modal-title" className="text-lg font-bold text-ink">
              {wallet ? "Ubah dompet" : "Tambah dompet"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              Saldo awal dompet baru adalah Rp0.
            </p>
          </div>
          <button
            aria-label="Tutup dialog dompet"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 disabled:opacity-50"
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            <X size={19} />
          </button>
        </div>
        <form className="space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium text-ink">
            Nama dompet
            <input
              autoFocus
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/10"
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
              placeholder="Contoh: Rekening Bank Utama"
              required
              value={name}
            />
          </label>
          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
            disabled={saving}
            type="submit"
          >
            <Plus size={17} />
            {saving ? "Menyimpan..." : wallet ? "Simpan perubahan" : "Tambah dompet"}
          </button>
          {wallet && walletCount > 1 && (
            <button
              className="w-full rounded-xl border border-rose-200 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
              disabled={saving}
              onClick={removeWallet}
              type="button"
            >
              {confirmDelete ? "Klik lagi untuk hapus dompet" : "Hapus dompet"}
            </button>
          )}
        </form>
      </section>
    </div>
  );
}

function SettingsModal({ darkMode, onToggleTheme, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="settings-modal-title"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        role="dialog"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 id="settings-modal-title" className="text-lg font-bold text-ink">
              Pengaturan
            </h2>
            <p className="mt-1 text-sm text-muted">
              Sesuaikan tampilan KeuanganKu.
            </p>
          </div>
          <button
            aria-label="Tutup pengaturan"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"
            onClick={onClose}
            type="button"
          >
            <X size={19} />
          </button>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-stone-100 p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint text-forest">
              {darkMode ? <Moon size={18} /> : <Sun size={18} />}
            </span>
            <span>
              <span className="block text-sm font-semibold text-ink">Mode gelap</span>
              <span className="mt-0.5 block text-xs text-muted">
                Simpan pilihan tema pada perangkat ini
              </span>
            </span>
          </div>
          <button
            aria-checked={darkMode}
            aria-label="Mode gelap"
            className={`relative h-6 w-11 shrink-0 rounded-full transition ${
              darkMode ? "bg-forest" : "bg-stone-300"
            }`}
            onClick={onToggleTheme}
            role="switch"
            type="button"
          >
            <span
              className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                darkMode ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>
        <button
          className="mt-5 w-full rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-600 transition hover:bg-stone-50"
          onClick={onClose}
          type="button"
        >
          Selesai
        </button>
      </section>
    </div>
  );
}

function ExportModal({ onClose, onExport }) {
  const today = new Date();
  const [from, setFrom] = useState(localDateString(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(localDateString(today));
  const [exporting, setExporting] = useState("");
  const [error, setError] = useState("");

  const exportFile = async (format) => {
    if (!from || !to || from > to) {
      setError("Tanggal awal harus sama dengan atau sebelum tanggal akhir.");
      return;
    }

    setExporting(format);
    setError("");
    try {
      await onExport(format, from, to);
      onClose();
    } catch (exportError) {
      setError(exportError.message || "Laporan gagal dibuat. Silakan coba lagi.");
    } finally {
      setExporting("");
    }
  };

  const formats = [
    { id: "excel", label: "Excel (.xlsx)", description: "Ringkasan dan data terpisah per lembar", icon: FileSpreadsheet },
    { id: "csv", label: "CSV (.csv)", description: "Format ringan yang mudah dibuka di spreadsheet", icon: Download },
    { id: "pdf", label: "PDF (.pdf)", description: "Laporan siap dibaca dan dicetak", icon: FileText },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !exporting) onClose();
      }}
    >
      <section
        aria-labelledby="export-modal-title"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
        role="dialog"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 id="export-modal-title" className="text-lg font-bold text-ink">
              Unduh laporan
            </h2>
            <p className="mt-1 text-sm text-muted">
              Pilih rentang tanggal dan format laporan.
            </p>
          </div>
          <button
            aria-label="Tutup dialog ekspor"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-ink disabled:opacity-50"
            disabled={Boolean(exporting)}
            onClick={onClose}
            type="button"
          >
            <X size={19} />
          </button>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium text-ink">
            Dari tanggal
            <input
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-forest"
              onChange={(event) => setFrom(event.target.value)}
              required
              type="date"
              value={from}
            />
          </label>
          <label className="block text-sm font-medium text-ink">
            Sampai tanggal
            <input
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-forest"
              onChange={(event) => setTo(event.target.value)}
              required
              type="date"
              value={to}
            />
          </label>
        </div>

        <div className="space-y-2">
          {formats.map(({ id, label, description, icon: FormatIcon }) => (
            <button
              className="flex w-full items-center gap-3 rounded-xl border border-stone-200 p-3 text-left transition hover:border-forest/40 hover:bg-emerald-50/50 disabled:cursor-wait disabled:opacity-60"
              disabled={Boolean(exporting)}
              key={id}
              onClick={() => exportFile(id)}
              type="button"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forest">
                {exporting === id ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-forest border-t-transparent" />
                ) : (
                  <FormatIcon size={18} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">{label}</span>
                <span className="mt-0.5 block text-xs text-muted">{description}</span>
              </span>
              <Download className="shrink-0 text-stone-400" size={16} />
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const savedTheme = window.localStorage.getItem("keuanganku-theme");
    if (savedTheme === "dark") return true;
    if (savedTheme === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  const [transactions, setTransactions] = useState([]);
  const [transactionCount, setTransactionCount] = useState(0);
  const [categories, setCategories] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [dashboard, setDashboard] = useState({
    summary: { income: 0, expense: 0, balance: 0, savingsRate: 0 },
    expenseCategories: [],
    cashflow: [],
  });
  const [period, setPeriod] = useState("Bulan");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [walletFilter, setWalletFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [transactionPage, setTransactionPage] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [walletModal, setWalletModal] = useState(null);
  const [budgetModal, setBudgetModal] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activePage, setActivePage] = useState("Dashboard");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    window.localStorage.setItem("keuanganku-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");

    Promise.all([
      requestApi("/categories", { signal: controller.signal }),
      requestApi("/wallets", { signal: controller.signal }),
      requestApi(`/dashboard?period=${periodValues[period]}`, { signal: controller.signal }),
      requestApi(`/budgets?month=${localMonthString()}`, { signal: controller.signal }),
    ])
      .then(([categoryResponse, walletResponse, dashboardResponse, budgetResponse]) => {
        setCategories(categoryResponse.data);
        setWallets(walletResponse.data);
        setDashboard(dashboardResponse.data);
        setBudgets(budgetResponse.data);
      })
      .catch((error) => {
        if (error.name !== "AbortError") setLoadError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [period, reload]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setTransactionPage(0);
    }, 300);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      limit: "10",
      offset: String(transactionPage * 10),
    });
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (categoryFilter) params.set("category_id", categoryFilter);
    if (walletFilter) params.set("wallet_id", walletFilter);
    if (typeFilter) params.set("type", typeFilter);
    if (dateFrom) params.set("from", dateFrom);
    if (dateTo) params.set("to", dateTo);
    setLoading(true);

    requestApi(`/transactions?${params}`, { signal: controller.signal })
      .then((response) => {
        setTransactions(
          response.data.map((transaction) => ({
            ...transaction,
            ...getCategoryStyle(transaction.category, transaction.type),
          })),
        );
        setTransactionCount(response.pagination.total);
        setLoadError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setLoadError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    debouncedSearch,
    categoryFilter,
    walletFilter,
    typeFilter,
    dateFrom,
    dateTo,
    transactionPage,
    reload,
  ]);

  const totals = dashboard.summary;

  const pageSize = 10;
  const pageCount = Math.ceil(transactionCount / pageSize);
  const firstVisibleTransaction = transactionCount === 0 ? 0 : transactionPage * pageSize + 1;
  const lastVisibleTransaction = Math.min((transactionPage + 1) * pageSize, transactionCount);
  const hasActiveFilters = Boolean(
    search || categoryFilter || walletFilter || typeFilter || dateFrom || dateTo,
  );
  const resetTransactionFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setCategoryFilter("");
    setWalletFilter("");
    setTypeFilter("");
    setDateFrom("");
    setDateTo("");
    setTransactionPage(0);
  };

  const addTransaction = async (transaction) => {
    await requestApi("/transactions", {
      method: "POST",
      body: JSON.stringify(transaction),
    });
    setReload((current) => current + 1);
  };
  const saveBudget = async (categoryId, budget) => {
    await requestApi(`/budgets/${categoryId}`, {
      method: "PUT",
      body: JSON.stringify(budget),
    });
    setReload((current) => current + 1);
  };
  const removeBudget = async (categoryId) => {
    await requestApi(`/budgets/${categoryId}?month=${localMonthString()}`, {
      method: "DELETE",
    });
    setReload((current) => current + 1);
  };
  const saveWallet = async (walletId, name) => {
    await requestApi(walletId ? `/wallets/${walletId}` : "/wallets", {
      method: walletId ? "PUT" : "POST",
      body: JSON.stringify({ name }),
    });
    setReload((current) => current + 1);
  };
  const removeWallet = async (walletId) => {
    await requestApi(`/wallets/${walletId}`, { method: "DELETE" });
    if (walletFilter === String(walletId)) {
      setWalletFilter("");
      setTransactionPage(0);
    }
    setReload((current) => current + 1);
  };
  const exportReportFile = async (format, from, to) => {
    const params = new URLSearchParams({ from, to });
    const report = await requestApi(`/reports/export?${params}`);
    await downloadReport(format, report);
  };
  const today = new Date();
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const monthName = new Intl.DateTimeFormat("id-ID", { month: "long" }).format(today);
  const cashflow = dashboard.cashflow;
  const expenseCategories = dashboard.expenseCategories
    .filter((category) => category.amount > 0)
    .slice(0, 6);
  let expenseAngle = 0;
  const expenseGradient =
    expenseCategories.length > 0
      ? `conic-gradient(${expenseCategories
          .map((category, index) => {
            const start = expenseAngle;
            expenseAngle += category.percentage * 3.6;
            return `${categoryColors[index % categoryColors.length]} ${start}deg ${expenseAngle}deg`;
          })
          .join(", ")})`
      : "#edf1ee";
  const monthLabel = new Intl.DateTimeFormat("id-ID", {
      month: "long",
      year: "numeric",
  }).format(today);
  const navigateToPage = (page) => {
    setMobileOpen(false);
    setActivePage(page);
    if (page === "Pengaturan") {
      setSettingsOpen(true);
      return;
    }

    const sectionIds = {
      Dashboard: "dashboard-section",
      Transaksi: "transaction-section",
      Laporan: "report-section",
    };
    const target = document.getElementById(sectionIds[page]);
    if (window.matchMedia("(min-width: 1024px)").matches) {
      const main = document.querySelector("main");
      if (target && main) {
        const top = main.scrollTop + target.getBoundingClientRect().top -
          main.getBoundingClientRect().top - 96;
        main.scrollTo({ top, behavior: "auto" });
      }
      return;
    }

    target?.scrollIntoView({ behavior: "auto", block: "start" });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink lg:h-screen lg:min-h-0 lg:overflow-hidden">
      <div className="mx-auto flex min-h-screen max-w-[1600px] lg:h-full lg:min-h-0 lg:pl-[260px]">
        <Sidebar
          activePage={activePage}
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
          onNavigate={navigateToPage}
        />
        <main className="min-h-0 min-w-0 flex-1 lg:h-full lg:overflow-y-auto">
          <header className="sticky top-0 z-20 border-b border-stone-100 bg-white/90 backdrop-blur">
            <div className="flex h-[72px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-10">
              <div className="flex items-center gap-3">
                <button
                  aria-label="Buka menu"
                  className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 lg:hidden"
                  onClick={() => setMobileOpen(true)}
                >
                  <Menu size={20} />
                </button>
                <div>
                  <p className="text-sm font-semibold text-ink sm:text-base">{activePage}</p>
                  <p className="hidden text-xs text-muted sm:block">
                    Selamat datang kembali, Alya 👋
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  aria-label={darkMode ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
                  aria-pressed={darkMode}
                  className="rounded-xl border border-stone-200 p-2.5 text-stone-500 transition hover:bg-stone-50 hover:text-ink"
                  onClick={() => setDarkMode((current) => !current)}
                  title={darkMode ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
                  type="button"
                >
                  {darkMode ? <Sun size={17} /> : <Moon size={17} />}
                </button>
                <button className="hidden items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs font-medium text-stone-600 transition hover:border-stone-300 sm:flex">
                  <CalendarDays size={15} />
                  1 – {monthEnd} {monthName}
                  <ChevronDown size={14} className="text-stone-400" />
                </button>
                <button
                  aria-label="Notifikasi"
                  className="relative rounded-xl border border-stone-200 p-2.5 text-stone-500 hover:bg-stone-50"
                >
                  <Bell size={17} />
                  <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-rose-500 ring-2 ring-white" />
                </button>
                <button
                  className="flex items-center gap-2 rounded-xl bg-forest px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800 sm:px-4"
                  onClick={() => setShowModal(true)}
                >
                  <Plus size={16} />
                  <span className="hidden sm:inline">Tambah transaksi</span>
                  <span className="sm:hidden">Tambah</span>
                </button>
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-[1380px] px-4 py-7 pb-7 sm:px-7 sm:py-9 lg:px-10 lg:pb-80">
            <div
              className="mb-7 flex scroll-mt-24 flex-wrap items-end justify-between gap-4"
              id="dashboard-section"
            >
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.13em] text-forest">
                  {today.toLocaleDateString("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
                <h1 className="text-[26px] font-bold tracking-tight text-ink sm:text-[30px]">
                  Ringkasan keuangan
                </h1>
                <p className="mt-1.5 text-sm text-muted">
                  Pantau kondisi keuanganmu dalam satu tampilan.
                </p>
              </div>
              <button
                className="flex shrink-0 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs font-medium text-stone-600 transition hover:bg-stone-50 sm:px-4 sm:text-sm"
                onClick={() => setShowExportModal(true)}
                type="button"
              >
                <Download size={16} />
                <span className="hidden sm:inline">Unduh laporan</span>
                <span className="sm:hidden">Unduh</span>
              </button>
            </div>

            {loadError && (
              <div
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                role="alert"
              >
                <span>Gagal memuat data: {loadError}</span>
                <button
                  className="font-semibold underline underline-offset-2"
                  onClick={() => setReload((current) => current + 1)}
                >
                  Coba lagi
                </button>
              </div>
            )}

            <section aria-label="Ringkasan saldo" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard
                amount={totals.income - totals.expense}
                detail="periode bulan ini"
                icon={Wallet}
                title="Saldo bulan ini"
                tone="bg-[#eaf5ee] text-forest"
              />
              <SummaryCard
                amount={totals.income}
                detail="periode bulan ini"
                icon={ArrowDownLeft}
                title="Total pemasukan"
                tone="bg-sky-50 text-sky-700"
              />
              <SummaryCard
                amount={totals.expense}
                detail="periode bulan ini"
                icon={ArrowUpRight}
                title="Total pengeluaran"
                tone="bg-orange-50 text-orange-600"
              />
              <SummaryCard
                amount={totals.savingsRate}
                detail="dari target 30%"
                icon={TrendingUp}
                title="Tingkat tabungan"
                tone="bg-violet-50 text-violet-700"
                isPercent
              />
            </section>

            <section className="mt-6 rounded-2xl border border-stone-100 bg-white p-5 shadow-card sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-ink">Dompet & akun</h2>
                  <p className="mt-1 text-xs text-muted">
                    Saldo tiap dompet dihitung dari transaksi yang tercatat di dalamnya.
                  </p>
                </div>
                <button
                  className="flex items-center gap-2 rounded-xl bg-forest px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                  onClick={() => setWalletModal({ wallet: null })}
                  type="button"
                >
                  <Plus size={15} />
                  Tambah dompet
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {wallets.map((wallet, index) => (
                  <article
                    className="rounded-xl border border-stone-100 p-4"
                    key={wallet.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            index % 2 === 0
                              ? "bg-emerald-50 text-forest"
                              : "bg-sky-50 text-sky-700"
                          }`}
                        >
                          <Wallet size={18} />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-ink">{wallet.name}</h3>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {wallet.transactionCount} transaksi
                          </p>
                        </div>
                      </div>
                      <button
                        aria-label={`Ubah dompet ${wallet.name}`}
                        className="rounded-lg px-2 py-1 text-xs font-semibold text-forest hover:bg-mint"
                        onClick={() => setWalletModal({ wallet })}
                        type="button"
                      >
                        Ubah
                      </button>
                    </div>
                    <p className="mt-4 text-[11px] font-medium text-muted">Saldo saat ini</p>
                    <p className="mt-1 text-xl font-bold tracking-tight text-ink">
                      {formatCurrency(wallet.balance)}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                      <span className="text-emerald-700">
                        Masuk {formatCurrency(wallet.income)}
                      </span>
                      <span className="text-rose-600">
                        Keluar {formatCurrency(wallet.expense)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
              {wallets.length === 0 && (
                <p className="rounded-xl bg-stone-50 px-4 py-8 text-center text-sm text-muted">
                  Belum ada dompet. Tambahkan dompet sebelum mencatat transaksi.
                </p>
              )}
            </section>

            <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,1fr)]">
              <section className="rounded-2xl border border-stone-100 bg-white p-5 shadow-card sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-ink">Arus kas</h2>
                    <p className="mt-1 text-xs text-muted">
                      Perbandingan pemasukan dan pengeluaran
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="hidden items-center gap-3 text-[11px] text-muted sm:flex">
                      <span className="flex items-center gap-1.5">
                        <i className="h-2 w-2 rounded-full bg-forest" /> Pemasukan
                      </span>
                      <span className="flex items-center gap-1.5">
                        <i className="h-2 w-2 rounded-full bg-[#b9daca]" /> Pengeluaran
                      </span>
                    </div>
                    <select
                      aria-label="Periode grafik"
                      className="rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-xs font-medium text-stone-600 outline-none focus:border-forest"
                      onChange={(event) => setPeriod(event.target.value)}
                      value={period}
                    >
                      {Object.keys(periodValues).map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="mt-7 h-[250px] w-full">
                  <CashflowChart data={cashflow} />
                </div>
                <div className="mt-3 flex items-center gap-4 text-[11px] text-muted sm:hidden">
                  <span className="flex items-center gap-1.5">
                    <i className="h-2 w-2 rounded-full bg-forest" /> Pemasukan
                  </span>
                  <span className="flex items-center gap-1.5">
                    <i className="h-2 w-2 rounded-full bg-[#b9daca]" /> Pengeluaran
                  </span>
                </div>
              </section>

              <section className="rounded-2xl border border-stone-100 bg-white p-5 shadow-card sm:p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-base font-bold text-ink">Pengeluaran</h2>
                    <p className="mt-1 text-xs text-muted">Berdasarkan kategori</p>
                  </div>
                  <button
                    aria-label="Pilihan pengeluaran"
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-50"
                  >
                    <MoreHorizontal size={19} />
                  </button>
                </div>
                <div className="mt-7 flex items-center justify-center">
                  <div
                    className="relative flex h-[168px] w-[168px] items-center justify-center rounded-full"
                    style={{ background: expenseGradient }}
                  >
                    <div className="flex h-[116px] w-[116px] flex-col items-center justify-center rounded-full bg-white">
                      <span className="text-[10px] font-medium text-muted">Total bulan ini</span>
                      <span className="mt-1 text-lg font-bold tracking-tight text-ink">
                        {formatCompactCurrency(totals.expense)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-6 space-y-3">
                  {expenseCategories.map((item, index) => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-stone-600">
                        <i
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: categoryColors[index % categoryColors.length] }}
                        />
                        {item.name}
                      </span>
                      <span className="font-semibold text-ink">{item.percentage}%</span>
                    </div>
                  ))}
                  {expenseCategories.length === 0 && (
                    <p className="text-center text-xs text-muted">
                      Belum ada pengeluaran bulan ini.
                    </p>
                  )}
                </div>
              </section>
            </div>

            <section className="mt-6 rounded-2xl border border-stone-100 bg-white p-5 shadow-card sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-ink">Anggaran bulanan</h2>
                  <p className="mt-1 text-xs text-muted">
                    Pantau pengeluaran gabungan semua dompet per kategori untuk {monthLabel}.
                  </p>
                </div>
                <button
                  className="flex items-center gap-2 rounded-xl bg-forest px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                  onClick={() => setBudgetModal({ budget: null })}
                >
                  <Plus size={15} />
                  Tambah anggaran
                </button>
              </div>

              {budgets.length === 0 ? (
                <p className="rounded-xl bg-stone-50 px-4 py-8 text-center text-sm text-muted">
                  Belum ada kategori pengeluaran yang bisa dianggarkan.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {budgets.map((budget, index) => {
                    const hasBudget = budget.budget !== null;
                    const statusStyles = {
                      normal: {
                        border: "border-stone-100",
                        track: "bg-stone-100",
                        fill: "bg-forest",
                        text: "text-emerald-700",
                        label: "Aman",
                      },
                      warning: {
                        border: "border-amber-200",
                        track: "bg-amber-100",
                        fill: "bg-amber-500",
                        text: "text-amber-700",
                        label: "Mendekati batas",
                      },
                      over: {
                        border: "border-rose-200",
                        track: "bg-rose-100",
                        fill: "bg-rose-500",
                        text: "text-rose-700",
                        label: "Melebihi anggaran",
                      },
                      unset: {
                        border: "border-stone-100",
                        track: "bg-stone-100",
                        fill: "bg-stone-300",
                        text: "text-stone-500",
                        label: "Belum diatur",
                      },
                    }[budget.status];
                    const style = getCategoryStyle(budget.category, "expense");
                    const CategoryIcon = style.icon;
                    return (
                      <article
                        key={budget.category_id}
                        className={`rounded-xl border p-4 ${statusStyles.border}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.color}`}
                            >
                              <CategoryIcon size={16} />
                            </span>
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-semibold text-ink">
                                {budget.category}
                              </h3>
                              <p className={`mt-0.5 flex items-center gap-1 text-[11px] font-medium ${statusStyles.text}`}>
                                {(budget.status === "warning" || budget.status === "over") && (
                                  <TriangleAlert size={12} />
                                )}
                                {statusStyles.label}
                              </p>
                            </div>
                          </div>
                          <button
                            className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-forest hover:bg-mint"
                            onClick={() => setBudgetModal({ budget })}
                          >
                            {hasBudget ? "Ubah" : "Atur"}
                          </button>
                        </div>
                        <div className="mt-4 flex items-baseline justify-between gap-2">
                          <p className="text-sm font-bold text-ink">
                            {formatCurrency(budget.spent)}
                            <span className="ml-1 text-[11px] font-normal text-muted">terpakai</span>
                          </p>
                          {hasBudget ? (
                            <p className={`text-xs font-semibold ${statusStyles.text}`}>
                              {budget.percentage}%
                            </p>
                          ) : (
                            <p className="text-xs text-muted">Tanpa batas</p>
                          )}
                        </div>
                        <div
                          aria-label={
                            hasBudget
                              ? `${budget.percentage}% dari batas anggaran`
                              : "Anggaran belum diatur"
                          }
                          className={`mt-2 h-2 overflow-hidden rounded-full ${statusStyles.track}`}
                          role="progressbar"
                          aria-valuenow={hasBudget ? Math.min(budget.percentage, 100) : 0}
                          aria-valuemin="0"
                          aria-valuemax="100"
                        >
                          <div
                            className={`h-full rounded-full transition-all ${statusStyles.fill}`}
                            style={{
                              width: hasBudget ? `${Math.min(budget.percentage, 100)}%` : "0%",
                              backgroundColor:
                                budget.status === "unset"
                                  ? categoryColors[index % categoryColors.length]
                                  : undefined,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-[11px] text-muted">
                          {hasBudget
                            ? `Batas ${formatCurrency(budget.budget)} · ${
                                budget.remaining >= 0
                                  ? `sisa ${formatCurrency(budget.remaining)}`
                                  : `kelebihan ${formatCurrency(Math.abs(budget.remaining))}`
                              }`
                            : "Tetapkan batas agar pengeluaran lebih terkontrol."}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-stone-100 pt-4 text-[11px] text-muted">
                <span className="flex items-center gap-1.5">
                  <i className="h-2 w-2 rounded-full bg-forest" /> Aman
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="h-2 w-2 rounded-full bg-amber-500" /> Peringatan mulai 80%
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="h-2 w-2 rounded-full bg-rose-500" /> Melebihi batas
                </span>
              </div>
            </section>

            <section
              aria-labelledby="report-section-title"
              className="mt-6 scroll-mt-24 rounded-2xl border border-stone-100 bg-white p-5 shadow-card sm:p-6"
              id="report-section"
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-ink" id="report-section-title">
                    Laporan keuangan
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Ringkasan pemasukan dan pengeluaran untuk {monthLabel}.
                  </p>
                </div>
                <button
                  className="flex items-center gap-2 rounded-xl bg-forest px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                  onClick={() => setShowExportModal(true)}
                  type="button"
                >
                  <Download size={15} />
                  Unduh laporan lengkap
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <SummaryCard
                  amount={totals.income}
                  detail="pemasukan bulan ini"
                  icon={ArrowDownLeft}
                  title="Total pemasukan"
                  tone="bg-sky-50 text-sky-700"
                />
                <SummaryCard
                  amount={totals.expense}
                  detail="pengeluaran bulan ini"
                  icon={ArrowUpRight}
                  title="Total pengeluaran"
                  tone="bg-orange-50 text-orange-600"
                />
                <SummaryCard
                  amount={totals.balance}
                  detail="pemasukan dikurangi pengeluaran"
                  icon={Wallet}
                  title="Selisih bulan ini"
                  tone="bg-[#eaf5ee] text-forest"
                />
              </div>
              <div className="mt-5 border-t border-stone-100 pt-4">
                <h3 className="text-sm font-semibold text-ink">Pengeluaran per kategori</h3>
                {expenseCategories.length > 0 ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {expenseCategories.map((category, index) => (
                      <div
                        className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-3 py-2.5 text-xs"
                        key={category.id}
                      >
                        <span className="flex min-w-0 items-center gap-2 text-stone-600">
                          <i
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor: categoryColors[index % categoryColors.length],
                            }}
                          />
                          <span className="truncate">{category.name}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-ink">
                          {formatCurrency(category.amount)} · {category.percentage}%
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted">Belum ada pengeluaran bulan ini.</p>
                )}
              </div>
            </section>

            <section
              className="mt-6 scroll-mt-24 overflow-hidden rounded-2xl border border-stone-100 bg-white shadow-card"
              id="transaction-section"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-6">
                <div>
                  <h2 className="text-base font-bold text-ink">Riwayat transaksi</h2>
                  <p className="mt-1 text-xs text-muted">
                    Cari dan saring transaksi berdasarkan detail yang kamu ingat.
                  </p>
                </div>
                <div className="grid w-full gap-3 sm:grid-cols-2 xl:grid-cols-6">
                  <label className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2.5 sm:col-span-2">
                    <Search size={15} className="shrink-0 text-stone-400" />
                    <input
                      aria-label="Cari keterangan transaksi"
                      className="w-full min-w-0 bg-transparent text-xs outline-none placeholder:text-stone-400"
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Cari keterangan transaksi..."
                      value={search}
                    />
                  </label>
                  <label className="sr-only" htmlFor="transaction-category-filter">
                    Filter kategori transaksi
                  </label>
                  <select
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs text-stone-600 outline-none focus:border-forest"
                    id="transaction-category-filter"
                    onChange={(event) => {
                      setCategoryFilter(event.target.value);
                      setTransactionPage(0);
                    }}
                    value={categoryFilter}
                  >
                    <option value="">Semua kategori</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  <label className="sr-only" htmlFor="transaction-wallet-filter">
                    Filter dompet transaksi
                  </label>
                  <select
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs text-stone-600 outline-none focus:border-forest"
                    id="transaction-wallet-filter"
                    onChange={(event) => {
                      setWalletFilter(event.target.value);
                      setTransactionPage(0);
                    }}
                    value={walletFilter}
                  >
                    <option value="">Semua dompet</option>
                    {wallets.map((wallet) => (
                      <option key={wallet.id} value={wallet.id}>
                        {wallet.name}
                      </option>
                    ))}
                  </select>
                  <label className="sr-only" htmlFor="transaction-type-filter">
                    Filter jenis transaksi
                  </label>
                  <select
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs text-stone-600 outline-none focus:border-forest"
                    id="transaction-type-filter"
                    onChange={(event) => {
                      setTypeFilter(event.target.value);
                      setTransactionPage(0);
                    }}
                    value={typeFilter}
                  >
                    <option value="">Semua jenis</option>
                    <option value="income">Pemasukan</option>
                    <option value="expense">Pengeluaran</option>
                  </select>
                  <label className="flex flex-col gap-1 text-[10px] font-medium text-muted">
                    Dari tanggal
                    <input
                      aria-label="Tanggal mulai transaksi"
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-600 outline-none focus:border-forest"
                      max={dateTo || undefined}
                      onChange={(event) => {
                        setDateFrom(event.target.value);
                        setTransactionPage(0);
                      }}
                      type="date"
                      value={dateFrom}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[10px] font-medium text-muted">
                    Sampai tanggal
                    <input
                      aria-label="Tanggal akhir transaksi"
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-600 outline-none focus:border-forest"
                      min={dateFrom || undefined}
                      onChange={(event) => {
                        setDateTo(event.target.value);
                        setTransactionPage(0);
                      }}
                      type="date"
                      value={dateTo}
                    />
                  </label>
                  {hasActiveFilters && (
                    <button
                      className="self-end rounded-xl border border-stone-200 px-3 py-2.5 text-xs font-medium text-stone-600 transition hover:bg-stone-50"
                      onClick={resetTransactionFilters}
                      type="button"
                    >
                      Hapus filter
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead>
                    <tr className="border-y border-stone-100 bg-[#fbfcfb] text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-400">
                      <th className="px-6 py-3.5">Transaksi</th>
                      <th className="px-4 py-3.5">Kategori</th>
                      <th className="px-4 py-3.5">Dompet</th>
                      <th className="px-4 py-3.5">Tanggal</th>
                      <th className="px-4 py-3.5 text-right">Jumlah</th>
                      <th className="w-10 px-4 py-3.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {loading && (
                      <tr>
                        <td className="px-6 py-10 text-center text-sm text-muted" colSpan="6">
                          Memuat transaksi...
                        </td>
                      </tr>
                    )}
                    {!loading && transactions.map((transaction) => {
                      const Icon = transaction.icon;
                      return (
                        <tr
                          key={transaction.id}
                          className="border-b border-stone-50 last:border-0 hover:bg-[#fcfdfc]"
                        >
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${transaction.color}`}
                              >
                                <Icon size={16} />
                              </span>
                              <span className="text-sm font-semibold text-ink">
                                {transaction.description}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-stone-500">
                            {transaction.category}
                          </td>
                          <td className="px-4 py-3.5 text-xs font-medium text-stone-600">
                            {transaction.wallet}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-stone-500">
                            {formatDate(transaction.date)}
                          </td>
                          <td
                            className={`px-4 py-3.5 text-right text-sm font-semibold ${
                              transaction.type === "income"
                                ? "text-emerald-700"
                                : "text-ink"
                            }`}
                          >
                            {transaction.type === "income" ? "+" : "−"}
                            {formatCurrency(transaction.amount)}
                          </td>
                          <td className="px-4 py-3.5 text-center text-stone-400">
                            <button aria-label={`Opsi ${transaction.description}`}>
                              <MoreHorizontal size={17} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {!loading && transactions.length === 0 && (
                      <tr>
                        <td className="px-6 py-10 text-center text-sm text-muted" colSpan="6">
                          {hasActiveFilters
                            ? "Tidak ada transaksi yang cocok dengan filter ini."
                            : "Belum ada transaksi."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-stone-100 px-5 py-4 sm:px-6">
                <p aria-live="polite" className="text-xs text-muted">
                  Menampilkan {firstVisibleTransaction}–{lastVisibleTransaction} dari {transactionCount} transaksi
                </p>
                <div className="flex items-center gap-2">
                  <button
                    aria-label="Halaman transaksi sebelumnya"
                    className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
                    disabled={transactionPage === 0 || loading}
                    onClick={() => setTransactionPage((current) => Math.max(0, current - 1))}
                  >
                    Sebelumnya
                  </button>
                  <span className="text-xs text-muted">
                    {pageCount === 0 ? 0 : transactionPage + 1} / {pageCount}
                  </span>
                  <button
                    aria-label="Halaman transaksi berikutnya"
                    className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
                    disabled={transactionPage + 1 >= pageCount || loading}
                    onClick={() => setTransactionPage((current) => current + 1)}
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            </section>

            <footer className="py-6 text-center text-[11px] text-stone-400">
              KeuanganKu · Kelola keuangan dengan lebih bijak
            </footer>
          </div>
        </main>
      </div>
      {showModal && (
        <TransactionModal
          categories={categories}
          wallets={wallets}
          onAdd={addTransaction}
          onClose={() => setShowModal(false)}
        />
      )}
      {walletModal && (
        <WalletModal
          wallet={walletModal.wallet}
          walletCount={wallets.length}
          onClose={() => setWalletModal(null)}
          onDelete={removeWallet}
          onSave={saveWallet}
        />
      )}
      {settingsOpen && (
        <SettingsModal
          darkMode={darkMode}
          onClose={() => {
            setSettingsOpen(false);
            setActivePage("Dashboard");
          }}
          onToggleTheme={() => setDarkMode((current) => !current)}
        />
      )}
      {budgetModal && (
        <BudgetModal
          budget={budgetModal.budget}
          categories={categories}
          month={localMonthString()}
          onClose={() => setBudgetModal(null)}
          onDelete={removeBudget}
          onSave={saveBudget}
        />
      )}
      {showExportModal && (
        <ExportModal
          onClose={() => setShowExportModal(false)}
          onExport={exportReportFile}
        />
      )}
    </div>
  );
}

export default App;
