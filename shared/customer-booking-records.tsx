"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { CustomerFrame } from "./customer-home";
import { CustomerPageIntro } from "./customer-page-intro";
import styles from "./customer-booking-records.module.css";

type OwnBooking = { id: string; status: string; created_at: string; wedding_date: string; wedding_location: string;
  wedding_start_time: string; final_price: string; submission_snapshot: { customerName: string;
  whatsapp: string; email: string; note: string | null }; package_snapshot: { name: string;
  description: string; durationMinutes: number; basePrice: string; items: { id: string; name: string }[] };
  promotion_snapshot: { title: string } | null };
type History = { id: string; to_status: string; occurred_at: string };
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const date = (value: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(value));
const statusMessage: Record<string, string> = {
  "Menunggu Konfirmasi": "Pengajuan tersimpan. Tim Ranur akan meninjau ketersediaan sebelum mengonfirmasi booking.",
  "Menunggu Pembayaran": "Booking menunggu pembayaran sesuai status yang dicatat tim Ranur.",
  "Booking Berhasil": "Booking telah dikonfirmasi oleh tim Ranur.",
  "Menunggu Pembatalan Booking": "Permintaan pembatalan sedang menunggu keputusan tim Ranur.",
  "Dibatalkan": "Booking ini telah dibatalkan.",
  "Menunggu Reschedule Booking": "Permintaan perubahan jadwal sedang menunggu keputusan tim Ranur.",
};

export function CustomerBookingRecords({ records, initialHistory = [], initialDetailError = false, unavailable = false, error = false, loading = false }: {
  records: OwnBooking[]; initialHistory?: History[]; initialDetailError?: boolean; unavailable?: boolean; error?: boolean; loading?: boolean;
}) {
  const [selected, setSelected] = useState<OwnBooking | null>(records[0] ?? null);
  const [history, setHistory] = useState<History[]>(initialHistory);
  const [detailState, setDetailState] = useState<"idle" | "loading" | "error">(initialDetailError ? "error" : "idle");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [copyMessage, setCopyMessage] = useState("");
  const request = useRef(0);
  const statuses = useMemo(() => [...new Set(records.map((record) => record.status))], [records]);
  const visible = useMemo(() => records.filter((record) =>
    (status === "all" || record.status === status) &&
    `${record.id} ${record.package_snapshot.name} ${record.wedding_location}`.toLocaleLowerCase("id-ID").includes(query.trim().toLocaleLowerCase("id-ID"))), [records, status, query]);
  function filter(nextQuery: string, nextStatus: string) {
    setQuery(nextQuery); setStatus(nextStatus);
    if (selected && ((nextStatus !== "all" && selected.status !== nextStatus) ||
      !`${selected.id} ${selected.package_snapshot.name} ${selected.wedding_location}`.toLocaleLowerCase("id-ID").includes(nextQuery.trim().toLocaleLowerCase("id-ID")))) {
      request.current += 1; setSelected(null); setHistory([]); setDetailState("idle"); setCopyMessage("");
    }
  }
  async function choose(record: OwnBooking) {
    const serial = ++request.current;
    setSelected(record); setDetailState("loading"); setHistory([]); setCopyMessage("");
    try {
      const response = await fetch(`/api/customer/bookings/${encodeURIComponent(record.id)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("DETAIL_FAILED");
      const result = await response.json();
      if (serial !== request.current || result.booking?.booking?.id !== record.id) return;
      setSelected(result.booking.booking); setHistory(result.booking.history); setDetailState("idle");
    } catch { if (serial === request.current) setDetailState("error"); }
  }
  async function copy() {
    if (!selected || detailState !== "idle") return;
    const summary = `No. Booking: ${selected.id}\nStatus: ${selected.status}\nPaket: ${selected.package_snapshot.name}\nTanggal: ${date(selected.wedding_date)}\nWaktu: ${selected.wedding_start_time.slice(0, 5)}\nLokasi: ${selected.wedding_location}\nHarga akhir: ${rupiah.format(Number(selected.final_price))}`;
    try { await navigator.clipboard.writeText(summary); setCopyMessage("Ringkasan booking berhasil disalin."); }
    catch { setCopyMessage("Tidak dapat menyalin otomatis. Silakan salin detail booking secara manual."); }
  }
  return <CustomerFrame active="Booking Saya"><CustomerPageIntro variant="history" currentLabel="Booking Saya" eyebrow="YOUR BRIDAL JOURNEY"
    title={<>Booking <em>Saya.</em></>} description="Semua rencana pendampinganmu dalam satu tempat. Lihat detail acara, paket yang dipilih, dan perkembangan konfirmasi booking."
    action={<Link className={styles.primary} href="/booking">+ Buat Booking Baru</Link>} />
    <main id="main" className={`${styles.wrap} ${styles.main}`}>
      {!loading && !error && !unavailable && <section aria-label="Ringkasan booking" className={styles.overview}><Summary label="Total Booking" value={records.length} icon="calendar" /><Summary label="Menunggu Konfirmasi" value={records.filter((row) => row.status === "Menunggu Konfirmasi").length} icon="clock" /><Summary label="Dikonfirmasi" value={records.filter((row) => row.status === "Booking Berhasil").length} icon="check" /></section>}
      {loading ? <State title="Menyiapkan booking, dear." copy="Data booking sedang dimuat." /> : unavailable ? <State title="Booking Saya belum tersedia." copy="Riwayat booking belum tersedia saat ini." /> : error ? <State title="Booking belum dapat ditampilkan." copy="Coba muat ulang halaman." alert /> : records.length === 0 ? <State title="Belum ada booking, dear." copy="Ketika kamu mengajukan pendampingan, seluruh informasi dan statusnya akan muncul di halaman ini." /> :
        <div className={styles.workspace}>
          <section aria-label="Daftar booking" className={styles.list}><div className={styles.listTop}><p className={styles.eyebrow}>YOUR RESERVATIONS</p><h2>Daftar Booking</h2><p>Pilih salah satu booking untuk melihat detail lengkap.</p>
            <label className={styles.search}>Cari booking<input type="search" value={query} onChange={(event) => filter(event.target.value, status)} placeholder="Cari nomor, paket, atau lokasi..." /></label>
            <div className={styles.filterRow}><label>Filter status booking<select value={status} onChange={(event) => filter(query, event.target.value)}><option value="all">Semua status</option>{statuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><span role="status">{visible.length} booking</span></div>
          </div><div className={styles.bookingList} aria-label="Hasil pencarian booking">{visible.length === 0 ? <p className={styles.noMatches}>Tidak ada booking yang cocok dengan pencarian atau filter ini.</p> : visible.map((record) => <button type="button" key={record.id} aria-pressed={selected?.id === record.id} onClick={() => choose(record)} className={styles.bookingItem}><span className={styles.itemTop}><span className={styles.reference}>{record.id}</span><span className={styles.status} data-status={record.status}>{record.status}</span></span><strong>{record.package_snapshot.name}</strong><span>{date(record.wedding_date)} · {record.wedding_start_time.slice(0, 5)}</span><small>{record.wedding_location}</small></button>)}</div></section>
          <section aria-label="Detail booking" className={styles.detail}>{!selected ? <p role="status" className={styles.placeholder}>Pilih booking dari daftar untuk melihat detailnya.</p> : detailState === "loading" ? <p role="status" className={styles.placeholder}>Memuat detail dan riwayat booking…</p> : detailState === "error" ? <div role="alert" className={styles.placeholder}><p>Detail booking belum dapat dimuat.</p><button type="button" onClick={() => choose(selected)}>Coba lagi</button></div> : <>
            <div className={styles.detailHero}><p className={styles.eyebrow}>BOOKING DETAILS · RANUR BRIDAL CARE</p><h2>{selected.package_snapshot.name}</h2><div className={styles.itemTop}><span className={styles.status} data-status={selected.status}>{selected.status}</span><span className={styles.reference}>No. Booking: {selected.id}</span></div></div>
            <div className={styles.detailSection}><h3>Status &amp; Perkembangan</h3><div className={styles.message} role="status" data-status={selected.status}><strong>{selected.status}</strong><p>{statusMessage[selected.status] ?? "Lihat riwayat untuk perkembangan booking ini."}</p></div>{history.length ? <ol className={styles.timeline}>{history.map((event) => <li key={event.id}><strong>{event.to_status}</strong><small>{date(event.occurred_at)}</small></li>)}</ol> : <p>Belum ada riwayat status.</p>}</div>
            <div className={styles.detailSection}><h3>Detail Acara</h3><dl className={styles.infoGrid}><Info label="Tanggal Wedding" value={date(selected.wedding_date)} /><Info label="Waktu Mulai" value={selected.wedding_start_time.slice(0, 5)} /><Info label="Estimasi Selesai" value={finish(selected.wedding_start_time, selected.package_snapshot.durationMinutes)} /><Info label="Lokasi Wedding" value={selected.wedding_location} /><Info label="Tanggal Pengajuan" value={date(selected.created_at)} /></dl></div>
            <div className={styles.detailSection}><h3>Paket Pendampingan <small>Detail saat booking</small></h3><div className={styles.package}><strong>{selected.package_snapshot.name}</strong><p>{selected.package_snapshot.durationMinutes} menit</p><p>{selected.package_snapshot.description || "Tidak ada deskripsi paket."}</p><p>Harga dasar {rupiah.format(Number(selected.package_snapshot.basePrice))}</p><p>Promo saat pengajuan: {selected.promotion_snapshot?.title ?? "Tidak ada promo."}</p><p>Harga akhir <strong>{rupiah.format(Number(selected.final_price))}</strong></p><h4>Layanan yang termasuk</h4><ul>{selected.package_snapshot.items.map((item) => <li key={item.id}>{item.name}</li>)}</ul></div></div>
            <div className={styles.detailSection}><h3>Informasi Customer</h3><dl className={styles.infoGrid}><Info label="Nama Lengkap" value={selected.submission_snapshot.customerName} /><Info label="WhatsApp" value={selected.submission_snapshot.whatsapp} /><Info label="Email" value={selected.submission_snapshot.email} /></dl></div>
            <div className={styles.detailSection}><h3>Catatan Tambahan</h3><p className={styles.note}>{selected.submission_snapshot.note || "Tidak ada catatan tambahan."}</p></div>
            <div className={styles.detailSection}><div className={styles.actions}><button type="button" onClick={copy}>Salin Ringkasan Booking</button><Link className={styles.primary} href="/booking">Booking Baru →</Link></div><p role="status" aria-live="polite">{copyMessage}</p><p className={styles.hint}>Informasi paket dan harga diambil dari detail yang tersimpan saat pengajuan. Bukti pembayaran, pembatalan dan perubahan jadwal belum tersedia.</p></div>
          </>}</section>
        </div>}
    </main></CustomerFrame>;
}
function Info({ label, value }: { label: string; value: string }) { return <div><dt>{label}</dt><dd>{value}</dd></div>; }
function finish(time: string, minutes: number) { const match = /^(\d{2}):(\d{2})/.exec(time); if (!match || !Number.isFinite(minutes)) return "Tidak tersedia"; const total = Number(match[1]) * 60 + Number(match[2]) + minutes; return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`; }
function Icon({ kind }: { kind: "calendar" | "clock" | "check" | "empty" }) { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">{kind === "calendar" ? <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></> : kind === "clock" ? <><circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/></> : kind === "check" ? <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></> : <><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M8 3v4m8-4v4M3.5 10h17"/><path d="M12 14c-1-2-4 0-2 2l2 2 2-2c2-2-1-4-2-2Z"/></>}</svg>; }
function Summary({ label, value, icon }: { label: string; value: number; icon: "calendar" | "clock" | "check" }) { return <div><div><small>{label}</small><strong>{value}</strong></div><span><Icon kind={icon} /></span></div>; }
function State({ title, copy, alert = false }: { title: string; copy: string; alert?: boolean }) { return <section role={alert ? "alert" : "status"} className={styles.state}><span className={styles.stateIcon}><Icon kind="empty" /></span><h2>{title}</h2><p>{copy}</p><Link className={styles.primary} href="/booking">Pilih Paket &amp; Booking</Link></section>; }
