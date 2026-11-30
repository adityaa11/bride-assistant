"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { PublicPackageDetail } from "./server/public-package-read";
import { LiveAvailabilityCalendar } from "./live-availability-calendar";
import styles from "./customer-booking.module.css";

type FormValue = { customerName: string; whatsapp: string; email: string; weddingDate: string;
  weddingStartTime: string; weddingLocation: string; note: string };
const initial: FormValue = { customerName: "", whatsapp: "", email: "", weddingDate: "",
  weddingStartTime: "", weddingLocation: "", note: "" };
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const longDate = (value: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" })
  .format(new Date(`${value}T00:00:00`));
const whatsappHint = "Gunakan nomor WhatsApp Indonesia seperti 081234567890 atau +628123456789.";
function normalizeWhatsapp(value: string) {
  const compact = value.replace(/[\s().-]/g, "");
  if (/^0\d+$/.test(compact)) return `+62${compact.slice(1)}`;
  if (/^8\d+$/.test(compact)) return `+62${compact}`;
  if (/^62\d+$/.test(compact)) return `+${compact}`;
  return compact;
}

export function PreparedBookingForm({ packages, selectedId, prepared }: {
  packages: readonly PublicPackageDetail[]; selectedId?: string; prepared: boolean;
}) {
  const [packageId, setPackageId] = useState(selectedId ?? "");
  const [submissionKey] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState(initial);
  const [state, setState] = useState<"idle" | "loading" | "error" | "success">("idle");
  const [message, setMessage] = useState("");
  const [whatsappError, setWhatsappError] = useState("");
  const whatsappRef = useRef<HTMLInputElement>(null);
  const [bookingId, setBookingId] = useState("");
  const [availabilityRevision, setAvailabilityRevision] = useState(0);
  const selectedPackage = packages.find((pkg) => pkg.id === packageId);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!prepared || !selectedPackage || !form.weddingDate) return;
    const whatsapp = normalizeWhatsapp(form.whatsapp);
    if (!/^\+[1-9]\d{7,14}$/.test(whatsapp)) {
      setWhatsappError(whatsappHint); setState("error"); setMessage("");
      whatsappRef.current?.focus();
      return;
    }
    setWhatsappError("");
    setState("loading"); setMessage("Mengirim pengajuan…");
    try {
      const response = await fetch("/api/customer/bookings", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, whatsapp, note: form.note || null, packageId: selectedPackage.id, submissionKey }) });
      const result = await response.json();
      if (!response.ok) {
        const invalidWhatsapp = result.error === "INVALID_INPUT" && Array.isArray(result.fields) && result.fields.includes("whatsapp");
        setWhatsappError(invalidWhatsapp ? whatsappHint : "");
        setState("error"); setMessage(result.error === "CONFLICT" ? "Kunci pengajuan ini sudah dipakai untuk data berbeda. Periksa data atau mulai pengajuan baru." :
          result.error === "INVALID_INPUT" ? invalidWhatsapp ? "" : "Periksa kembali nama, kontak, tanggal, waktu, dan lokasi." :
          result.error === "NOT_FOUND" ? "Paket ini tidak tersedia lagi. Pilih paket lain." : "Tanggal tidak tersedia atau pengajuan belum dapat diproses. Pilih tanggal lain atau coba lagi.");
        if (invalidWhatsapp) whatsappRef.current?.focus();
        if (result.error === "CONFLICT") setAvailabilityRevision((value) => value + 1);
        return;
      }
      setBookingId(result.booking.id); setState("success");
      setMessage(`Booking ${result.booking.id} tersimpan dengan status Menunggu Konfirmasi.`);
    } catch {
      setState("error"); setMessage("Koneksi terputus. Coba lagi; pengajuan yang sama menggunakan kunci yang sama.");
    }
  }

  if (state === "success") return <section role="status" aria-live="polite" className={styles.success}>
    <div className={styles.successIcon} aria-hidden="true">✓</div>
    <div className={styles.eyebrow}>REQUEST RECEIVED</div>
    <h2>Booking berhasil diajukan ♡</h2><b>Menunggu Konfirmasi</b>
    <p>{message}</p><Link className={styles.submit} href="/booking-saya">Lihat Booking Saya</Link>
    <span className={styles.visuallyHidden}>Nomor booking {bookingId} tersimpan.</span>
  </section>;

  return <div className={styles.grid} id="bookingContents">
    <LiveAvailabilityCalendar bookingLayout selected={form.weddingDate}
      onSelect={(weddingDate) => setForm((current) => ({ ...current, weddingDate }))}
      revision={availabilityRevision} />
    <section aria-labelledby="formTitle" className={`${styles.card} ${styles.formCard}`}>
      <header className={styles.formHead}>
        <div className={styles.eyebrow}>NEW BOOKING REQUEST</div>
        <h2 id="formTitle">Detail pendampingan</h2>
        <p>Lengkapi informasi berikut untuk mengajukan booking.</p>
      </header>
      <form className={styles.form} onSubmit={submit}>
        <label>Pilihan Paket *
          <select aria-label="Pilihan Paket" value={packageId} required onChange={(event) => setPackageId(event.target.value)}>
            <option value="">Pilih paket pendampingan</option>
            {packages.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.name} · {pkg.durationMinutes / 60} jam pendampingan</option>)}
          </select>
        </label>
        {selectedPackage && <div aria-label="Paket pilihan" className={styles.selectedPackage}>
          <p>PAKET PILIHAN</p><h3>{selectedPackage.name}</h3>
        </div>}
        {selectedPackage && <div className={styles.packageDetail}>
          {selectedPackage.description && <p className={styles.packageDescription}>{selectedPackage.description}</p>}
          <div className={styles.packageFact}><span>Harga dasar</span><strong>{rupiah.format(selectedPackage.basePrice)}</strong></div>
          {selectedPackage.items.length > 0 && <div className={styles.packageItems}>
            <span>Isi paket ({selectedPackage.items.length})</span>
            <ul>{selectedPackage.items.slice(0, 3).map((item) => <li key={item.id}>{item.name}</li>)}</ul>
            {selectedPackage.items.length > 3 && <details><summary>Lihat {selectedPackage.items.length - 3} layanan lainnya</summary>
              <ul>{selectedPackage.items.slice(3).map((item) => <li key={item.id}>{item.name}</li>)}</ul>
            </details>}
          </div>}
          {selectedPackage.offer && <div className={styles.packageFact}><span>Promo tersedia</span><strong>{selectedPackage.offer.title}</strong></div>}
        </div>}
        <div className={styles.two}>
          <label>Nama Lengkap *<input name="customerName" autoComplete="name" placeholder="Nama lengkap" value={form.customerName} maxLength={120} required onChange={(event) => setForm((current) => ({ ...current, customerName: event.target.value }))} /></label>
          <label>WhatsApp *<input ref={whatsappRef} name="whatsapp" type="tel" autoComplete="tel" inputMode="tel" placeholder="081234567890 atau +628123456789" value={form.whatsapp} required aria-invalid={!!whatsappError} aria-describedby="whatsapp-help" onChange={(event) => { setForm((current) => ({ ...current, whatsapp: event.target.value })); setWhatsappError(""); }} /><span id="whatsapp-help" className={whatsappError ? styles.fieldError : styles.fieldHint}>{whatsappError || "Nomor 08 akan disimpan dalam format +62."}</span></label>
        </div>
        <label>Email *<input name="email" type="email" autoComplete="email" placeholder="nama@email.com" value={form.email} maxLength={254} required onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} /></label>
        <div className={styles.two}>
          <label>Tanggal wedding *<input name="weddingDate" placeholder="Pilih dari kalender" value={form.weddingDate ? longDate(form.weddingDate) : ""} readOnly required /><span className={styles.fieldHint}>Tanggal dipilih melalui kalender di sebelah kiri.</span></label>
          <label>Waktu mulai *<input name="weddingStartTime" type="time" value={form.weddingStartTime} required onChange={(event) => setForm((current) => ({ ...current, weddingStartTime: event.target.value }))} /></label>
        </div>
        <label>Lokasi wedding *<input name="weddingLocation" placeholder="Venue, area, atau kota" value={form.weddingLocation} maxLength={500} required onChange={(event) => setForm((current) => ({ ...current, weddingLocation: event.target.value }))} /></label>
        <label>Catatan<textarea name="note" placeholder="Informasi prosesi, kebutuhan khusus, atau detail lainnya" value={form.note} maxLength={2000} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} /></label>
        <div className={styles.summary}><small>RINGKASAN PENGAJUAN</small>
          <strong>{form.weddingDate ? longDate(form.weddingDate) : "Belum ada tanggal dipilih"}</strong>
          <span>{selectedPackage ? `${selectedPackage.name} · ${selectedPackage.durationMinutes / 60} jam pendampingan` : "Pilih paket pendampingan dan tanggal wedding."}</span>
        </div>
        {message && <p role={state === "error" ? "alert" : "status"} className={styles.message}>{message}</p>}
        <button className={styles.submit} type="submit" disabled={!prepared || !selectedPackage || !form.weddingDate || state === "loading"}>{state === "loading" ? "Menyimpan…" : <>Ajukan Booking <span aria-hidden="true">→</span></>}</button>
        {!prepared && <p role="status" className={styles.tip}>Pengajuan booking belum tersedia.</p>}
        <p className={styles.tip}>Booking yang diajukan akan memiliki status <strong>Menunggu Konfirmasi</strong>. Tim Ranur akan memeriksa jadwal dan mengonfirmasi detailnya.</p>
      </form>
    </section>
  </div>;
}
