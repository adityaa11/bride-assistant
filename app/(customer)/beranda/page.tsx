import { CustomerHome, type LiveHomeBooking } from "@/shared/customer-home";
import { listCustomerBookings, preparedBookingEnabled } from "@/shared/server/customer-booking-service";
import { loadPublicPackages } from "@/shared/server/public-package-read";

export default async function CustomerHomePage() {
  const [packageResult, bookingResult] = await Promise.all([
    loadPublicPackages(),
    preparedBookingEnabled() ? listCustomerBookings() : Promise.resolve(null),
  ]);
  return <CustomerHome
    livePackages={packageResult.ok ? packageResult.packages : []}
    packagesError={!packageResult.ok}
    liveBookings={bookingResult?.ok ? JSON.parse(JSON.stringify(bookingResult.value)) as LiveHomeBooking[] : []}
    bookingsError={bookingResult === null || !bookingResult.ok}
  />;
}
