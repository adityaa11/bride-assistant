import { CustomerFrame } from "./customer-home";
import type { PublicPackageDetail } from "./server/public-package-read";
import { PreparedBookingForm } from "./prepared-booking-form";
import referenceStyles from "./customer-booking.module.css";
import styles from "./customer-package-selection.module.css";
import { CustomerPageIntro } from "./customer-page-intro";

export function CustomerPackageSelection({ packages, selectedId, error = false, prepared = false }: {
  packages: readonly PublicPackageDetail[]; selectedId?: string; error?: boolean; prepared?: boolean;
}) {
  const selected = packages.find((pkg) => pkg.id === selectedId);
  return <CustomerFrame active="Booking Baru">
    <CustomerPageIntro currentLabel="Booking Baru" eyebrow="LET'S PLAN YOUR BEAUTIFUL DAY"
      title={<>Find your perfect date,<br /><em>we&apos;ll take care of the rest.</em></>}
      description="Pilih tanggal dan paket yang kamu inginkan, lalu lengkapi detail acara. Tim Ranur akan meninjau pengajuanmu dan mengonfirmasi ketersediaan pendamping."
      action={<div className={referenceStyles.steps}>{[["01", "Pilih Tanggal"], ["02", "Pilih Paket"], ["03", "Lengkapi Detail"]].map(([number, label]) =>
        <span className={referenceStyles.step} key={number}><b>{number}</b>{label}</span>)}</div>
      } />
    <main id="main" className={referenceStyles.wrap}>
      {error && <p role="alert" className={styles.notice}>Paket belum dapat dimuat. Coba muat ulang halaman.</p>}
      {!error && packages.length === 0 && <p role="status" className={styles.notice}>Belum ada paket yang dipublikasikan. Booking belum dapat dimulai.</p>}
      <PreparedBookingForm key={selected?.id ?? "none"} packages={packages} selectedId={selected?.id} prepared={prepared && !error} />
    </main>
  </CustomerFrame>;
}
