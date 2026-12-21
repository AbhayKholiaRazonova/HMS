export function statements(s, from, to, centre) {
  const accounts = s.settings.accounts;
  const entries = [...s.ledger, ...s.rows.filter((r) => r.module === 16)]
    .map((r) => ({ id: r.id, ...r.data }))
    .filter(
      (d) =>
        d.Debit &&
        (d.Date || s.day) <= to &&
        (!centre || (d["Cost centre"] || "Administration") === centre),
    );
  const period = entries.filter((d) => (d.Date || s.day) >= from);
  function balances(rows) {
    return accounts.map((a) => {
      let debit = 0,
        credit = 0;
      for (const d of rows) {
        if (d.Debit === a.name) debit += d["Debit amount"];
        if (d.Credit === a.name) credit += d["Credit amount"];
      }
      return { ...a, debit, credit, value: debit - credit };
    });
  }
  const current = balances(period),
    total = balances(entries);
  const sum = (list, k) =>
    list.reduce((n, x) => n + (x.category === k ? x.value : 0), 0);
  const cash = ["Cash", "UPI", "Bank", "Card", "Bank transfer"];
  const amount = (xs) => xs.reduce((n, d) => n + d["Debit amount"], 0);
  const incoming = amount(
    period.filter((d) => cash.includes(d.Debit) && !cash.includes(d.Credit)),
  );
  const outgoing = amount(
    period.filter((d) => !cash.includes(d.Debit) && cash.includes(d.Credit)),
  );
  const revenue = -sum(current, "Revenue"),
    expenses = sum(current, "Expense");
  const assets = sum(total, "Asset"),
    liabilities = -sum(total, "Liability"),
    equity =
      -sum(total, "Equity") - sum(total, "Revenue") - sum(total, "Expense");
  const group = (key, category) =>
    [...new Set(period.map((x) => x["Cost centre"] || "Administration"))].map(
      (c) => [
        c,
        amount(
          period.filter(
            (d) =>
              (d["Cost centre"] || "Administration") === c &&
              accounts.some(
                (a) => a.name === d[key] && a.category === category,
              ),
          ),
        ),
      ],
    );
  return {
    "Trial balance": [
      ["Debit", amount(period)],
      ["Credit", period.reduce((n, d) => n + d["Credit amount"], 0)],
      ...current
        .filter((x) => x.debit || x.credit)
        .map((a) => [
          a.code + " · " + a.name,
          Math.abs(a.value),
          a.value < 0 ? "Credit" : "Debit",
        ]),
    ],
    "Profit and loss": [
      ["Service revenue", revenue],
      ["Expenses", expenses],
      ["Net result", revenue - expenses],
    ],
    "Balance sheet": [
      ["Assets", assets],
      ["Liabilities", liabilities],
      ["Equity including result", equity],
      ["Difference", assets - liabilities - equity],
    ],
    "Cash flow": [
      ["Inflows", incoming],
      ["Outflows", outgoing],
      ["Net movement", incoming - outgoing],
    ],
    "Revenue by department": group("Credit", "Revenue"),
    "Expense by department": group("Debit", "Expense"),
    Receivables: total
      .filter((a) => a.name === "Patient receivable")
      .map((a) => [a.name, a.value]),
    Payables: total
      .filter((a) => a.category === "Liability")
      .map((a) => [a.name, -a.value]),
    "General ledger": period.map((d) => [
      d.id + " · " + (d.Date || s.day),
      d["Debit amount"],
      d.Debit + " → " + d.Credit + " · " + d.Source,
    ]),
    "Chart of accounts": accounts.map((a) => [
      a.code,
      a.name,
      a.category + " · " + (a.parent || "Root"),
    ]),
  };
}
export function exportRows(report, values) {
  downloadCsv(report, [
    ["Item", "Amount (INR) or value", "Details"],
    ...values.map(([k, v, t]) => [
      k,
      typeof v === "number" ? (v / 100).toFixed(2) : v,
      t,
    ]),
  ]);
}
export function downloadCsv(report, rows) {
  const escape = (v) =>
    '"' +
    String(v ?? "")
      .replace(/^\s*[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const csv = rows.map((row) => row.map(escape).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = report + ".csv";
  link.click();
  URL.revokeObjectURL(link.href);
}
