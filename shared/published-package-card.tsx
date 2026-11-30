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
const amount = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

export function PublishedPackageCard({ package: pkg, variant, position, selectionAction }: PublishedPackageCardProps) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const accented = position % 2 === 0;
  const shownItems = pkg.items.slice(0, 3);
  const moreItems = pkg.items.slice(3);
  return (
    <article className={`${styles.card} ${accented ? styles.accent : ""}`} data-variant={variant} data-package-id={pkg.id} data-position={position}>
      {pkg.signatureCare && <span className={styles.badge}>SIGNATURE CARE</span>}
      <div className={styles.topline}>
        <span className={styles.number}>{String(position).padStart(2, "0")}.</span>
      </div>
      <p className={styles.category}>BRIDAL CARE</p>
      <h3 className={expanded ? "" : styles.preview}>{pkg.name}</h3>
      <span className={styles.duration}>{pkg.durationMinutes % 60 === 0 ? `${pkg.durationMinutes / 60} jam` : `${pkg.durationMinutes} menit`} pendampingan</span>
      <p className={`${styles.description} ${expanded ? "" : styles.preview}`}>{pkg.description || "Deskripsi paket belum tersedia."}</p>
      <div className={styles.facts}>
        <h4>Service &amp; Actions</h4>
        {pkg.items.length ? <ul>{shownItems.map((item) => <li key={item.id}>{item.name}</li>)}</ul>
          : <p>Rincian layanan belum tersedia.</p>}
        {!expanded && moreItems.length > 0 && <p className={styles.more}>+{moreItems.length} layanan lainnya</p>}
        <div id={detailsId} hidden={!expanded} className={styles.details}>
          {moreItems.length > 0 && <ul>{moreItems.map((item) => <li key={item.id}>{item.name}</li>)}</ul>}
          {pkg.offer ? <section className={styles.offer} aria-label="Penawaran aktif">
            <h4>{pkg.offer.title}</h4>
            <p>{pkg.offer.type === "percentage" ? `${pkg.offer.value}%` : currency.format(pkg.offer.value)} diskon · {pkg.offer.startsOn}–{pkg.offer.endsOn}</p>
            <p>{pkg.offer.description || "Keterangan penawaran belum tersedia."}</p>
          </section> : null}
        </div>
        <p className={styles.price}>Harga: Rp. {amount.format(pkg.basePrice)}</p>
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
