export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export const TN_SHIPPING_INR = 70;
export const INDIA_SHIPPING_INR = 150;

export function isTamilNaduState(state?: string | null): boolean {
  if (!state) return false;
  const normalized = state.trim().toLowerCase().replace(/[^a-z]/g, "");
  return normalized === "tamilnadu" || normalized === "tn";
}

export function calculateOrderTotals(
  subtotalInr: number,
  state?: string | null
) {
  const shippingInr =
    subtotalInr <= 0
      ? 0
      : isTamilNaduState(state ?? "Tamil Nadu")
        ? TN_SHIPPING_INR
        : INDIA_SHIPPING_INR;
  const gstInr = 0;
  const totalInr = subtotalInr + shippingInr;
  return {
    subtotalInr,
    shippingInr,
    gstInr,
    totalInr,
  };
}

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];
