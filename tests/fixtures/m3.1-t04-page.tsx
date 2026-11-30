"use client";

import { useState } from "react";
import { PublishedPackageCard } from "@/shared/published-package-card";
import type { PublicPackageDetail } from "@/shared/server/public-package-read";
import "@/app/globals.css";

const base: PublicPackageDetail = {
  id: "flagged", name: "The Intimate Care", description: "Pendampingan personal untuk hari istimewa. ".repeat(3),
  durationMinutes: 180, basePrice: 1800000, signatureCare: true,
  items: [{ id: "one", name: "Persiapan busana", type: "service" }],
  offer: { id: "offer", title: "Penawaran spesial", description: "Berlaku untuk pemesanan awal.", type: "percentage", value: 10, startsOn: "2026-11-01", endsOn: "2026-12-31" },
};
const examples: PublicPackageDetail[] = [
  base,
  { ...base, id: "plain", name: "The Gentle Companion", description: "Singkat.", signatureCare: false, items: [], offer: null },
  { ...base, id: "long", name: "PENDAMPINGANPERSONALPENGANTINWANITAYANGSANGATPANJANG", description: "Rangkaian hari yang indah dan penuh perhatian. ".repeat(15), signatureCare: true,
    items: Array.from({ length: 12 }, (_, index) => ({ id: String(index), name: `Layanan panjang ${index + 1} PERSIAPANBUSANAPENGANTIN`, type: index % 2 ? "action" : "service" })) },
  { ...base, id: "empty", name: "The Full Day Care", description: "", signatureCare: false, items: [], offer: null },
];

export default function PackageCardHarness() {
  const [reversed, setReversed] = useState(false);
  const [allFlagged, setAllFlagged] = useState(false);
  const packages = (reversed ? [...examples].reverse() : examples).map((pkg) =>
    allFlagged ? { ...pkg, signatureCare: true } : pkg);
  return <main style={{ padding: "1rem" }}>
    <button type="button" onClick={() => setReversed((value) => !value)}>Ubah Urutan</button>
    <button type="button" onClick={() => setAllFlagged((value) => !value)}>Semua Signature Care</button>
    {(["public", "customer"] as const).map((variant) => <section key={variant} aria-label={`${variant} cards`}>
      <h1>{variant}</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,16rem),1fr))", gap: "1rem" }}>
        {packages.map((pkg, index) => <PublishedPackageCard key={pkg.id} package={pkg} variant={variant} position={index + 1}
          selectionAction={<a href={`/booking?packageId=${encodeURIComponent(pkg.id)}`}>Pilih Paket</a>} />)}
      </div>
    </section>)}
  </main>;
}
