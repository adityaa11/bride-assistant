import { CustomerBookingRecords } from "@/shared/customer-booking-records";
import { listCustomerBookings, preparedBookingEnabled, readCustomerBooking } from "@/shared/server/customer-booking-service";

export default async function BookingHistoryPage() {
  if (!preparedBookingEnabled()) return <CustomerBookingRecords records={[]} unavailable />;
  let records = [];
  let initialHistory = [];
  let initialDetailError = false;
  let error = false;
  try {
    const result = await listCustomerBookings();
    if (!result.ok) error = true;
    else {
      records = JSON.parse(JSON.stringify(result.value));
      try {
        const detail = records[0] ? await readCustomerBooking(records[0].id) : null;
        initialHistory = detail?.ok ? JSON.parse(JSON.stringify((detail.value as { history: unknown[] }).history)) : [];
        initialDetailError = Boolean(detail && !detail.ok);
      } catch { initialDetailError = true; }
    }
  } catch { error = true; }
  return <CustomerBookingRecords records={records} initialHistory={initialHistory} initialDetailError={initialDetailError} error={error} />;
}
