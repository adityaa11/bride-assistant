"use client";

import { useId, useState, type ReactNode } from "react";
import type { PublicPackageDetail } from "./server/public-package-read";
import styles from "./published-package-card.module.css";

export type PublishedPackageCardProps = Readonly<{
  package: PublicPackageDetail;
  variant: "public" | "customer";
  position: number;
  selectionAction: ReactNode;
}>;

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0,
});

export function PublishedPackageCard({ package: pkg, variant, position, selectionAction }: PublishedPackageCardProps) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const accented = position % 2 === 0;
  return (
    <article className={`${styles.card} ${styles[variant]} ${accented ? styles.accent : ""}`} data-package-id={pkg.id} data-position={position}>
      {pkg.signatureCare && <span className={styles.badge}>SIGNATURE CARE</span>}
      <div className={styles.topline}>
        <span className={styles.number}>{String(position).padStart(2, "0")}.</span>
        <span className={styles.duration}>{pkg.durationMinutes} menit</span>
      </div>
      {variant === "public" && <p className={styles.category}>BRIDAL CARE</p>}
      <h3>{pkg.name}</h3>
      <p className={`${styles.description} ${expanded ? "" : styles.preview}`}>{pkg.description || "Deskripsi paket belum tersedia."}</p>
      <div className={styles.facts} id={detailsId} hidden={!expanded}>
        <p className={styles.price}>Harga dasar {currency.format(pkg.basePrice)}</p>
        <h4>Layanan dalam paket</h4>
        {pkg.items.length ? <ul>{pkg.items.map((item) => <li key={item.id}>{item.name} · {item.type === "service" ? "Service" : "Action"}</li>)}</ul>
          : <p>Rincian layanan belum tersedia.</p>}
        {pkg.offer ? <section className={styles.offer} aria-label="Penawaran aktif">
          <h4>{pkg.offer.title}</h4>
          <p>{pkg.offer.type === "percentage" ? `${pkg.offer.value}%` : currency.format(pkg.offer.value)} diskon · {pkg.offer.startsOn}–{pkg.offer.endsOn}</p>
          <p>{pkg.offer.description || "Keterangan penawaran belum tersedia."}</p>
        </section> : <p>Belum ada penawaran aktif.</p>}
      </div>
      <div className={styles.actions}>
        <div className={styles.selection}>{selectionAction}</div>
        <button type="button" aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpanded((value) => !value)}>
          {expanded ? "Tutup Detail" : "Detail Paket"}
        </button>
      </div>
    </article>
  );
}
