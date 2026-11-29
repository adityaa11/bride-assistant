import type { ReactNode } from "react";
import Link from "next/link";
import styles from "./customer-page-intro.module.css";

export function CustomerPageIntro({ currentLabel, eyebrow, title, description, action, variant = "booking" }: {
  currentLabel: string; eyebrow: string; title: ReactNode; description: string;
  action?: ReactNode; variant?: "booking" | "history";
}) {
  return <section className={`${styles.intro} ${styles[variant]}`}>
    <div className={styles.wrap}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}><Link href="/beranda">Beranda</Link> / {currentLabel}</nav>
      <p className={styles.eyebrow}>{eyebrow}</p>
      <h1>{title}</h1>
      <p className={styles.description}>{description}</p>
      {action}
    </div>
  </section>;
}
