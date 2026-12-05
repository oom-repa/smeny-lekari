/** Měsíc ve tvaru YYYY-MM → interval [od, do) a hranice roku. */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  const next = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
  return { from: `${month}-01`, to: `${next}-01`, yearFrom: `${y}-01-01`, yearTo: `${y + 1}-01-01` };
}

export function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}
