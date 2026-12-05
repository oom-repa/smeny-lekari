import type { Shift } from "@/lib/schema";
import { ATTESTATION_LABELS, STATUS_LABELS, formatCzk, formatDate, formatTime, shiftHours, shiftPay } from "@/lib/shifts";

const STATUS_COLORS: Record<string, string> = {
  free: "bg-emerald-100 text-emerald-800",
  reserved: "bg-amber-100 text-amber-800",
  confirmed: "bg-sky-100 text-sky-800",
  done: "bg-slate-200 text-slate-700",
  missed: "bg-rose-100 text-rose-800",
  cancelled: "bg-slate-100 text-slate-500 line-through",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[status]}`}>{STATUS_LABELS[status]}</span>;
}

/** Hlavní údaje služby: termín, odbornost, požadavky, sazba. */
export function ShiftInfo({ shift }: { shift: Shift }) {
  const rate = shift.rateType === "hour" ? `${formatCzk(shift.rate)}/h` : `fix ${formatCzk(shift.rate)}`;
  return (
    <div>
      <div className="font-semibold">
        {formatDate(shift.date)} · {formatTime(shift.timeFrom)}–{formatTime(shift.timeTo)}{" "}
        <span className="font-normal text-slate-500">({shiftHours(shift)} h)</span>
      </div>
      <div className="text-sm text-slate-700">
        {shift.specialty} · {shift.position}. lékař · {ATTESTATION_LABELS[shift.attestationReq]}
      </div>
      <div className="text-sm">
        <span className="font-semibold text-teal-700">{rate}</span>
        <span className="text-slate-500"> = {formatCzk(shiftPay(shift))} za službu</span>
      </div>
      {shift.note && <div className="mt-1 text-sm text-slate-500">{shift.note}</div>}
    </div>
  );
}
