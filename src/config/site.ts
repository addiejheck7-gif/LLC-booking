export const site = {
  name: process.env.NEXT_PUBLIC_BUSINESS_NAME || "Neighborly Hands LLC",
  tagline:
    "Babysitting, dog walking, plant care and kid pickup from a neighbor you can count on.",
  serviceArea: process.env.NEXT_PUBLIC_SERVICE_AREA || "your neighborhood",
  timezone: process.env.NEXT_PUBLIC_BUSINESS_TIMEZONE || "America/New_York",
  /** Latest bookable date, in days from today. */
  maxDaysAhead: 90,
  /** Minimum notice for same-day bookings, in minutes. */
  leadMinutes: 60,
};
