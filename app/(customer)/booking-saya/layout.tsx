import { authorizeRequest } from "@/shared/server/authorization";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { CustomerBookingRecords } from "@/shared/customer-booking-records";

export default async function BookingHistoryLayout({ children }: { children: ReactNode }) {
  let decision;
  try { decision = await authorizeRequest({ requiredRole: "customer", payload: undefined, schema: z.undefined() }); }
  catch { return <CustomerBookingRecords records={[]} error />; }
  if (!decision.ok) redirect("/masuk");
  return children;
}
