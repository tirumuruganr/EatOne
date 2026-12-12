/* ------------------------------------------------------------------
   Couriers EAT ONE ships with, and how to open each one's official tracking.
   Checked in December 2026:
   - DHL and Blue Dart accept the tracking number in the link, so the customer
     lands straight on the result.
   - DTDC, India Post and The Professional Couriers have no link that fills the
     number in (India Post and DTDC also ask for a captcha), so the website copies
     the number first and the customer pastes it into the courier's tracking box.
   If a courier changes its website, update the url here only.
------------------------------------------------------------------- */

export const COURIERS = [
  {
    key: "indiapost",
    name: "India Post",
    note: "Speed Post / Registered Post",
    color: "#C8102E",
    prefillsNumber: false,
    url: () => "https://www.indiapost.gov.in/",
  },
  {
    key: "professional",
    name: "The Professional Couriers",
    note: "TPC",
    color: "#D71920",
    prefillsNumber: false,
    url: () => "https://www.tpcindia.com/",
  },
  {
    key: "dtdc",
    name: "DTDC",
    note: "Express parcels",
    color: "#1D3E8A",
    prefillsNumber: false,
    url: () => "https://www.dtdc.com/track-your-shipment/",
  },
  {
    key: "dhl",
    name: "DHL",
    note: "Express",
    color: "#D40511",
    prefillsNumber: true,
    url: (id) => `https://www.dhl.com/in-en/home/tracking.html?tracking-id=${encodeURIComponent(id)}&submit=1`,
  },
  {
    key: "bluedart",
    name: "Blue Dart",
    note: "Waybill",
    color: "#1A3C8E",
    prefillsNumber: true,
    url: (id) => `https://www.bluedart.com/web/guest/trackdartresult?trackFor=0&trackNo=${encodeURIComponent(id)}`,
  },
];

export function findCourier(key) {
  return COURIERS.find((c) => c.key === key) || null;
}

// Tracking numbers: letters, digits and dashes only (e.g. EE123456789IN, D12345678, 81234567890).
export function cleanTrackingId(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
}

export function isValidTrackingId(value) {
  return /^[A-Z0-9-]{6,40}$/.test(cleanTrackingId(value));
}
