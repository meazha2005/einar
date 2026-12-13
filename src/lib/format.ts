export const INDIA_TIME_ZONE = "Asia/Kolkata";

export function getSafeRedirectPath(raw: string | null | undefined): string {
  const val = String(raw || "").trim();
  if (!val || !val.startsWith("/") || val.startsWith("//") || val.startsWith("/\\")) {
    return "/";
  }
  return val;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export interface ProductDiscountInfo {
  hasDiscount: boolean;
  offerPriceInr: number;
  originalPriceInr: number | null;
  discountPercent: number;
  savingsInr: number;
}

export function getProductDiscount(
  offerPriceInr: number,
  originalPriceInr?: number | null
): ProductDiscountInfo {
  const offer = Math.max(0, Math.round(Number(offerPriceInr) || 0));
  const original =
    originalPriceInr === null || originalPriceInr === undefined
      ? null
      : Math.round(Number(originalPriceInr) || 0);

  if (original && offer > 0 && original > offer) {
    const savingsInr = original - offer;
    const discountPercent = Math.max(1, Math.round((savingsInr / original) * 100));
    return {
      hasDiscount: true,
      offerPriceInr: offer,
      originalPriceInr: original,
      discountPercent,
      savingsInr,
    };
  }

  return {
    hasDiscount: false,
    offerPriceInr: offer,
    originalPriceInr: original && original > 0 ? original : null,
    discountPercent: 0,
    savingsInr: 0,
  };
}

export function parseProductTags(badge?: string | null): string[] {
  if (!badge) return [];
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of String(badge).split(",")) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(trimmed);
  }
  return tags;
}

export function normalizeProductTags(badge?: string | null): string | null {
  const tags = parseProductTags(badge);
  return tags.length > 0 ? tags.join(", ") : null;
}

export function isNextImageConfigured(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const parsed = new URL(src);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "ztoitech.com" ||
        parsed.hostname === "www.ztoitech.com") &&
      parsed.pathname.startsWith("/einar/")
    );
  } catch {
    return false;
  }
}

const DEFAULT_CATEGORY_LABELS: Record<string, string> = {
  boxy: "Relaxed Boxy",
  tailored: "Regular Smart",
  graphic: "Back Print",
};

export function toCategorySlug(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export function formatCategoryDisplayName(
  slug: string,
  customLabels?: Record<string, string>
): string {
  const cleaned = String(slug || "").trim();
  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  if (customLabels?.[lower]) return customLabels[lower];
  if (customLabels?.[cleaned]) return customLabels[cleaned];
  if (DEFAULT_CATEGORY_LABELS[lower]) return DEFAULT_CATEGORY_LABELS[lower];
  return cleaned
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatIndianDateTime(value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: true,
    timeZone: INDIA_TIME_ZONE,
  }).format(date);
}

export function formatIndianDate(value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: INDIA_TIME_ZONE,
  }).format(date);
}

export function getIndianOrderDateStamp(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: INDIA_TIME_ZONE,
  })
    .format(date)
    .replace(/-/g, "");
}

export function formatIndianWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function formatOrderPaymentBreakdown(opts: {
  paymentMethod?: string | null;
  paymentStatus: string;
  totalInr: number;
  onlinePaidInr?: number;
  cashPaidInr?: number;
}): {
  methodLabel: string;
  splitLabel: string | null;
  collectedInr: number;
  balanceDueInr: number;
} {
  const total = Math.max(0, Math.round(Number(opts.totalInr) || 0));
  const method = (opts.paymentMethod || "razorpay").toLowerCase();
  let online = Math.max(0, Math.round(Number(opts.onlinePaidInr) || 0));
  const cash = Math.max(0, Math.round(Number(opts.cashPaidInr) || 0));

  // Fallback for legacy paid rows created before online_paid_inr existed
  if (opts.paymentStatus === "paid" && online === 0 && cash === 0) {
    if (method === "cash") {
      return {
        methodLabel: "Cash",
        splitLabel: null,
        collectedInr: total,
        balanceDueInr: 0,
      };
    }
    online = total;
  }

  const collected = Math.min(total, online + cash);
  const balanceDue =
    opts.paymentStatus === "paid" ? 0 : Math.max(0, total - collected);

  let methodLabel = "Online";
  let splitLabel: string | null = null;

  if (opts.paymentStatus === "pending" && collected === 0) {
    methodLabel = "Online (Pending)";
  } else if (online > 0 && cash > 0) {
    methodLabel =
      balanceDue > 0 ? "Online + Cash (Partial)" : "Online + Cash (Split)";
    splitLabel = `Online ${formatInr(online)} + Cash ${formatInr(cash)}${
      balanceDue > 0 ? ` • Balance Due ${formatInr(balanceDue)}` : ""
    }`;
  } else if (method === "cash" || (cash > 0 && online === 0)) {
    methodLabel = balanceDue > 0 ? "Cash (Partial)" : "Cash";
    if (balanceDue > 0) {
      splitLabel = `Paid Cash ${formatInr(cash)} • Balance Due ${formatInr(balanceDue)}`;
    }
  } else {
    methodLabel = balanceDue > 0 ? "Online (Partial)" : "Online";
    if (balanceDue > 0) {
      splitLabel = `Paid Online ${formatInr(online)} • Balance Due ${formatInr(balanceDue)}`;
    }
  }

  return {
    methodLabel,
    splitLabel,
    collectedInr: collected,
    balanceDueInr: balanceDue,
  };
}

export interface WhatsAppOrderItem {
  skuCode?: string;
  productName: string;
  sizeCode: string;
  colourName?: string;
  unitPriceInr?: number;
  quantity: number;
  lineTotalInr?: number;
}

export interface WhatsAppOrderAddress {
  recipientName?: string;
  phone?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface WhatsAppOrderPayload {
  orderNumber: string;
  invoiceNumber: string;
  orderSource?: "online" | "direct";
  customerName: string;
  customerPhone: string;
  address: WhatsAppOrderAddress;
  subtotalInr: number;
  shippingInr: number;
  totalInr: number;
  paymentMethod?: string | null;
  onlinePaidInr?: number;
  cashPaidInr?: number;
  paymentStatus: string;
  orderStatus?: string;
  razorpayPaymentId?: string | null;
  createdAt: string | Date;
  items: WhatsAppOrderItem[];
}

export function buildOrderWhatsAppMessage(order: WhatsAppOrderPayload): string {
  const dateFormatted = formatIndianDateTime(order.createdAt);
  const recipient = order.address.recipientName || order.customerName;
  const contactPhone = order.address.phone || order.customerPhone;
  const cityState = [order.address.city?.trim(), order.address.state?.trim()]
    .filter(Boolean)
    .join(", ");
  const pin = order.address.pincode?.trim();
  const locationLine =
    cityState && pin ? `${cityState} — ${pin}` : cityState || pin || null;

  const addressLines = [
    order.address.line1?.trim() || null,
    order.address.line2?.trim() || null,
    locationLine,
  ].filter(Boolean);

  const payment = formatOrderPaymentBreakdown({
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalInr: order.totalInr,
    onlinePaidInr: order.onlinePaidInr,
    cashPaidInr: order.cashPaidInr,
  });

  const itemLines = order.items.map((item) => {
    const sku = item.skuCode ? `SKU: ${item.skuCode} • ` : "";
    const colour = item.colourName ? ` • Colour: ${item.colourName}` : "";
    const priceInfo =
      typeof item.unitPriceInr === "number" && typeof item.lineTotalInr === "number"
        ? `   Qty: ${item.quantity} × ${formatInr(item.unitPriceInr)} = *${formatInr(item.lineTotalInr)}*`
        : `   Qty: ${item.quantity}`;
    return `• *${item.productName}*\n   ${sku}Size: ${item.sizeCode}${colour}\n${priceInfo}`;
  });

  const channelLabel =
    order.orderSource === "direct" ? "Direct Billing" : "Online Order";

  const lines = [
    `*EINAR™ — THE ONE WARRIOR • QUALITY TEES INDIA*`,
    `Order Invoice: *${order.invoiceNumber}*`,
    ``,
    `*Order Summary*`,
    `Order ID: *${order.orderNumber}* (${channelLabel})`,
    `Date: ${dateFormatted} IST`,
    `Payment Status: *${order.paymentStatus.toUpperCase()}* (${payment.methodLabel})`,
    ...(payment.splitLabel ? [`Payment Split: ${payment.splitLabel}`] : []),
    ...(order.orderStatus ? [`Order Status: *${order.orderStatus.toUpperCase()}*`] : []),
    ...(order.razorpayPaymentId ? [`Txn ID: ${order.razorpayPaymentId}`] : []),
    ``,
    `*Billed & Shipped To*`,
    recipient,
    ...addressLines,
    `Phone: ${contactPhone}`,
    ``,
    `*Items*`,
    ...itemLines,
    ``,
    `Subtotal: ${formatInr(order.subtotalInr)}`,
    `Delivery Charge: ${order.shippingInr === 0 ? "FREE" : formatInr(order.shippingInr)}`,
    `*Total Bill: ${formatInr(order.totalInr)}*`,
    ...(payment.balanceDueInr > 0
      ? [
          `Amount Paid: *${formatInr(payment.collectedInr)}*`,
          `Balance Due: *${formatInr(payment.balanceDueInr)}*`,
        ]
      : []),
    ``,
    `Thank you for shopping with *EINAR™ India*. Track your parcel anytime from your Order History page. For help, email studioeinar@gmail.com or reply directly to this message.`,
  ];

  return lines.join("\n");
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
