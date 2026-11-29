"use client";
import { useEffect, useState } from "react";
import { BookingCalendar, calendarDate } from "./booking-calendar";
import referenceStyles from "./customer-booking.module.css";
import styles from "./live-availability-calendar.module.css";

const monthStart = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const monthEnd = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0);
export function LiveAvailabilityCalendar({ selected, onSelect, revision = 0, bookingLayout = false }: {
  selected?: string; onSelect?: (date: string) => void; revision?: number; bookingLayout?: boolean;
}) {
  const [month, setMonth] = useState(() => monthStart(new Date()));
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    const controller = new AbortController();
    const from = calendarDate(monthStart(month));
    const to = calendarDate(monthEnd(month));
    fetch(`/api/customer/availability?from=${from}&to=${to}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error("AVAILABILITY_FAILED"); return response.json(); })
      .then((data: { dates: { date: string }[] }) => { setUnavailable(data.dates.map(({ date }) => date)); setState("ready"); })
      .catch(() => { if (!controller.signal.aborted) setState("error"); });
    return () => controller.abort();
  }, [month, revision]);
  const blocked = new Set(unavailable);
  const past = (date: Date) => calendarDate(date) < calendarDate(new Date());
  const shiftMonth = (direction: number) => {
    setState("loading");
    setMonth((value) => new Date(value.getFullYear(), value.getMonth() + direction, 1));
  };
  if (bookingLayout) return <section aria-labelledby="calendarTitle" className={`${referenceStyles.card} ${referenceStyles.calendarCard}`}>
    <div className={referenceStyles.calendarTop}><div>
      <div className={referenceStyles.eyebrow}>WEDDING CALENDAR</div>
      <h2 id="calendarTitle" aria-live="polite">{new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(month)}</h2>
      <p>Pilih tanggal untuk pengajuan booking.</p>
    </div><div className={referenceStyles.calendarActions}>
      <button type="button" aria-label="Bulan sebelumnya" disabled={month <= monthStart(new Date())} onClick={() => shiftMonth(-1)}>‹</button>
      <button type="button" aria-label="Bulan berikutnya" onClick={() => shiftMonth(1)}>›</button>
    </div></div>
    {state === "error" && <p role="alert" className={referenceStyles.note}>Ketersediaan belum dapat dimuat. <button type="button" onClick={() => { setState("loading"); setMonth((value) => new Date(value)); }}>Coba lagi</button></p>}
    <p role="status" className={referenceStyles.visuallyHidden}>{state === "loading" ? "Memuat ketersediaan tanggal…" : state === "ready" ? `${unavailable.length} tanggal tidak tersedia bulan ini.` : "Kalender tidak tersedia."}</p>
    <BookingCalendar month={month} selected={selected} onSelect={(value) => onSelect?.(value)}
      disabled={(date) => state !== "ready" || past(date) || blocked.has(calendarDate(date)) || !onSelect}
      unavailable={(date) => blocked.has(calendarDate(date))}
      classes={{ root: referenceStyles.calendar, grid: referenceStyles.calendarGrid,
        weekday: referenceStyles.calendarWeekday, day: referenceStyles.day,
        selected: referenceStyles.selected, disabled: referenceStyles.disabledDay,
        unavailable: referenceStyles.unavailable }}
      ariaLabel="Pilih tanggal pernikahan"
      labelDay={(date) => `${calendarDate(date)}, ${blocked.has(calendarDate(date)) ? "tidak tersedia" : "tersedia"}`}
      renderDay={(date, isSelected) => <><span>{date.getDate()}</span><small>{blocked.has(calendarDate(date)) ? "Penuh" : isSelected ? "Dipilih" : ""}</small></>}
    />
    <div className={referenceStyles.legend}><span><i />Dapat diajukan</span><span><i className={referenceStyles.legendSelected} />Dipilih</span><span><i className={referenceStyles.legendUnavailable} />Tidak tersedia</span></div>
    <p className={referenceStyles.note}>Tanggal yang dapat dipilih belum merupakan jaminan ketersediaan. Konfirmasi final dilakukan oleh tim Ranur setelah permintaan masuk.</p>
  </section>;
  return <div className={styles.wrap}>
    <div className={styles.toolbar}><button type="button" onClick={() => { setState("loading"); setMonth((value) => new Date(value.getFullYear(), value.getMonth() - 1, 1)); }} aria-label="Bulan sebelumnya">‹</button>
      <strong>{new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(month)}</strong>
      <button type="button" onClick={() => { setState("loading"); setMonth((value) => new Date(value.getFullYear(), value.getMonth() + 1, 1)); }} aria-label="Bulan berikutnya">›</button></div>
    {state === "error" ? <p role="alert">Ketersediaan belum dapat dimuat. <button type="button" onClick={() => { setState("loading"); setMonth((value) => new Date(value)); }}>Coba lagi</button></p> :
      <><p role="status">{state === "loading" ? "Memuat ketersediaan tanggal…" : unavailable.length ? `${unavailable.length} tanggal tidak tersedia bulan ini.` : "Semua tanggal mendatang bulan ini tersedia."}</p>
      <BookingCalendar month={month} selected={selected} onSelect={(value) => onSelect?.(value)}
        disabled={(date) => state !== "ready" || past(date) || blocked.has(calendarDate(date)) || !onSelect}
        unavailable={(date) => blocked.has(calendarDate(date))}
        classes={{ root: styles.calendar, grid: styles.grid, weekday: styles.weekday, day: styles.day,
          selected: styles.selected, disabled: styles.disabled, unavailable: styles.unavailable }}
        ariaLabel="Kalender ketersediaan" labelDay={(date) => `${calendarDate(date)}, ${blocked.has(calendarDate(date)) ? "tidak tersedia" : "tersedia"}`}
        renderDay={(date) => <span>{date.getDate()}</span>} /></>}
  </div>;
}
