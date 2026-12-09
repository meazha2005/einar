import nodemailer from "nodemailer";
import { getSmtpConfig } from "./env";
import {
  formatIndianDateTime,
  formatInr,
  formatOrderPaymentBreakdown,
} from "./format";

export interface InvoiceItemData {
  skuCode: string;
  productName: string;
  sizeCode: string;
  colourName: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface InvoiceAddressData {
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface InvoiceOrderData {
  orderNumber: string;
  invoiceNumber: string;
  orderSource?: "online" | "direct";
  createdAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: InvoiceAddressData;
  subtotalInr: number;
  shippingInr: number;
  gstInr: number;
  totalInr: number;
  paymentMethod?: string | null;
  onlinePaidInr?: number;
  cashPaidInr?: number;
  paymentStatus: string;
  orderStatus: string;
  razorpayPaymentId?: string | null;
  items: InvoiceItemData[];
}

export function buildInvoiceHtml(order: InvoiceOrderData): string {
  const dateFormatted = `${formatIndianDateTime(order.createdAt)} IST`;
  const paymentInfo = formatOrderPaymentBreakdown({
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalInr: order.totalInr,
    onlinePaidInr: order.onlinePaidInr,
    cashPaidInr: order.cashPaidInr,
  });
  const cityState = [order.address.city?.trim(), order.address.state?.trim()]
    .filter(Boolean)
    .join(", ");
  const pin = order.address.pincode?.trim();
  const locationLine =
    cityState && pin ? `${cityState} — ${pin}` : cityState || pin || "";
  const channelLabel =
    order.orderSource === "direct" ? "Direct Billing" : "Online Order";

  const itemRowsHtml = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 10px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#0b0c0e;">
          <strong>${escapeHtml(item.productName)}</strong><br/>
          <span style="color:#5e6470;font-size:11px;">SKU: ${escapeHtml(item.skuCode)} • Size: ${escapeHtml(item.sizeCode)} • Colour: ${escapeHtml(item.colourName)}</span>
        </td>
        <td style="padding:12px 10px;border-bottom:1px solid #e5e7eb;text-align:center;font-size:13px;color:#262930;">${item.quantity}</td>
        <td style="padding:12px 10px;border-bottom:1px solid #e5e7eb;text-align:right;font-size:13px;color:#262930;">${formatInr(item.unitPriceInr)}</td>
        <td style="padding:12px 10px;border-bottom:1px solid #e5e7eb;text-align:right;font-size:13px;font-weight:600;color:#0b0c0e;">${formatInr(item.lineTotalInr)}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Invoice ${escapeHtml(order.invoiceNumber)} — EINAR™</title>
</head>
<body style="margin:0;padding:24px;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#0b0c0e;">
  <div style="max-width:660px;margin:0 auto;background:#ffffff;border:1px solid #dfe2e7;border-radius:16px;overflow:hidden;">
    <div style="background:#0d0e11;color:#ffffff;padding:24px 28px;display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-size:22px;font-weight:700;letter-spacing:0.25em;">EINAR™</div>
        <div style="font-size:10px;letter-spacing:0.2em;color:#9ea3ab;margin-top:4px;">THE ONE WARRIOR • QUALITY TEES INDIA</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;letter-spacing:0.14em;color:#9ea3ab;text-transform:uppercase;">Order Invoice</div>
        <div style="font-size:15px;font-weight:700;margin-top:4px;">${escapeHtml(order.invoiceNumber)}</div>
      </div>
    </div>

    <div style="padding:26px 28px;">
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
        <tr>
          <td style="vertical-align:top;width:50%;padding-right:12px;">
            <div style="font-size:10px;letter-spacing:0.14em;color:#5e6470;text-transform:uppercase;margin-bottom:6px;">Billed & Shipped To</div>
            <div style="font-size:14px;font-weight:700;color:#0b0c0e;">${escapeHtml(order.address.recipientName)}</div>
            <div style="font-size:13px;color:#454a54;line-height:1.5;margin-top:4px;">
              ${order.address.line1 ? `${escapeHtml(order.address.line1)}<br/>` : ""}
              ${order.address.line2 ? `${escapeHtml(order.address.line2)}<br/>` : ""}
              ${locationLine ? `${escapeHtml(locationLine)}<br/>` : ""}
              Phone: ${escapeHtml(order.address.phone)}
            </div>
          </td>
          <td style="vertical-align:top;width:50%;text-align:right;">
            <div style="font-size:10px;letter-spacing:0.14em;color:#5e6470;text-transform:uppercase;margin-bottom:6px;">Order Summary</div>
            <div style="font-size:13px;color:#262930;line-height:1.7;">
              Order ID: <strong>${escapeHtml(order.orderNumber)}</strong> (${escapeHtml(channelLabel)})<br/>
              Date: ${escapeHtml(dateFormatted)}<br/>
              Payment: <strong style="text-transform:uppercase;">${escapeHtml(order.paymentStatus)}</strong> (${escapeHtml(paymentInfo.methodLabel)})<br/>
              ${paymentInfo.splitLabel ? `${escapeHtml(paymentInfo.splitLabel)}<br/>` : ""}
              ${order.razorpayPaymentId ? `Txn ID: ${escapeHtml(order.razorpayPaymentId)}` : ""}
            </div>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;margin-top:12px;">
        <thead>
          <tr style="background:#f6f7f9;">
            <th style="padding:10px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#5e6470;border-bottom:1px solid #dfe2e7;">Item</th>
            <th style="padding:10px;text-align:center;font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#5e6470;border-bottom:1px solid #dfe2e7;">Qty</th>
            <th style="padding:10px;text-align:right;font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#5e6470;border-bottom:1px solid #dfe2e7;">Unit Price</th>
            <th style="padding:10px;text-align:right;font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#5e6470;border-bottom:1px solid #dfe2e7;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
      </table>

      <table style="width:100%;border-collapse:collapse;margin-top:18px;">
        <tr>
          <td style="width:55%;"></td>
          <td style="width:45%;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
              <tr>
                <td style="padding:5px 0;color:#5e6470;">Subtotal</td>
                <td style="padding:5px 0;text-align:right;color:#262930;">${formatInr(order.subtotalInr)}</td>
              </tr>
              <tr>
                <td style="padding:5px 0;color:#5e6470;">Delivery Charge</td>
                <td style="padding:5px 0;text-align:right;color:#262930;">${order.shippingInr === 0 ? "FREE" : formatInr(order.shippingInr)}</td>
              </tr>
              <tr>
                <td style="padding:10px 0 0;border-top:1px solid #0b0c0e;font-size:15px;font-weight:700;color:#0b0c0e;">${paymentInfo.balanceDueInr > 0 ? "Total Bill" : "Total Paid"}</td>
                <td style="padding:10px 0 0;border-top:1px solid #0b0c0e;text-align:right;font-size:16px;font-weight:700;color:#0b0c0e;">${formatInr(order.totalInr)}</td>
              </tr>
              ${
                paymentInfo.balanceDueInr > 0
                  ? `<tr>
                <td style="padding:5px 0;color:#5e6470;">Amount Collected</td>
                <td style="padding:5px 0;text-align:right;font-weight:600;color:#262930;">${formatInr(paymentInfo.collectedInr)}</td>
              </tr>
              <tr>
                <td style="padding:5px 0;color:#b45309;font-weight:700;">Balance Due</td>
                <td style="padding:5px 0;text-align:right;color:#b45309;font-weight:700;">${formatInr(paymentInfo.balanceDueInr)}</td>
              </tr>`
                  : ""
              }
            </table>
          </td>
        </tr>
      </table>

      <div style="margin-top:26px;padding-top:16px;border-top:1px solid #eceef1;font-size:12px;color:#5e6470;line-height:1.6;">
        Thank you for shopping with <strong>EINAR™ India</strong>. Track your parcel anytime from your Order History page. For help, email <a href="mailto:studioeinar@gmail.com" style="color:#0b0c0e;">studioeinar@gmail.com</a> or reply directly to this email.
      </div>
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendOrderInvoiceEmail(
  order: InvoiceOrderData
): Promise<{ sent: boolean; error?: string }> {
  try {
    const smtp = getSmtpConfig();
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    const html = buildInvoiceHtml(order);
    await transporter.sendMail({
      from: `"EINAR™ India" <${smtp.user}>`,
      replyTo: "studioeinar@gmail.com",
      to: order.customerEmail,
      subject: `EINAR™ Order Confirmed & Invoice ${order.invoiceNumber} (${order.orderNumber})`,
      html,
    });

    return { sent: true };
  } catch (err) {
    console.error("Failed to send invoice email:", err);
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Email dispatch failed",
    };
  }
}
