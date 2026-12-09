"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";

const PHONE_DISPLAY = "+91 88380 16690";
const PHONE_TEL = "+918838016690";
const SUPPORT_EMAIL = "studioeinar@gmail.com";
const MAP_EMBED_URL =
  "https://www.google.com/maps?q=Coimbatore,Tamil%20Nadu,India&output=embed";
const MAP_OPEN_URL =
  "https://maps.google.com/?q=Coimbatore,Tamil+Nadu,India";

export default function ContactPage() {
  const { user } = useStore();
  const [nameInput, setNameInput] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [err, setErr] = useState("");

  const name = nameInput ?? user?.name ?? "";
  const email = emailInput ?? user?.email ?? "";
  const phone = phoneInput ?? user?.phone ?? "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error || "Could not send your message. Please check inputs.");
        return;
      }
      setSubmitted(true);
      setMessage("");
    } catch {
      setErr("Network error while sending message. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="border-b border-[#dfe2e7] pb-6">
        <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
          Customer Support • India
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0b0c0e] sm:text-4xl">
          CONTACT US
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#454a54]">
          Have a question about sizing, orders, fabric care, or bulk enquiries?
          Send us a message or reach us directly on phone.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Contact Form */}
        <section className="rounded-3xl border border-[#dfe2e7] bg-white p-6 shadow-xs sm:p-8 lg:col-span-6">
          <h2 className="font-display text-xl font-bold text-[#0b0c0e]">
            Send Us a Message
          </h2>
          <p className="mt-1 text-xs text-[#5e6470]">
            Fill in your details below and our team will get back to you soon.
          </p>

          {submitted ? (
            <div className="mt-6 rounded-2xl border border-[#dfe2e7] bg-[#f6f7f9] p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#0b0c0e]" />
              <h3 className="mt-3 font-display text-lg font-bold text-[#0b0c0e]">
                Message Received
              </h3>
              <p className="mt-1 text-xs text-[#5e6470]">
                Thank you for contacting EINAR™. We have saved your enquiry and
                will reach out shortly.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#0d0e11] px-6 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#262930]"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="contact-name"
                  className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase"
                >
                  Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Your full name"
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f9fafb] px-3.5 text-sm text-[#0b0c0e] focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-email"
                    className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase"
                  >
                    Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={190}
                    value={email}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.in"
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f9fafb] px-3.5 text-sm text-[#0b0c0e] focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-phone"
                    className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase"
                  >
                    Phone Number
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    required
                    minLength={7}
                    maxLength={25}
                    value={phone}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="8838016690"
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f9fafb] px-3.5 text-sm text-[#0b0c0e] focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  minLength={3}
                  maxLength={3000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your question, order detail, or enquiry..."
                  className="mt-1.5 w-full rounded-xl border border-[#d6d9e0] bg-[#f9fafb] p-3.5 text-sm text-[#0b0c0e] focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
                />
              </div>

              {err && (
                <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {err}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#0d0e11] px-6 text-xs font-semibold tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#262930] disabled:opacity-50"
              >
                <span>{submitting ? "Sending..." : "Submit Message"}</span>
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          )}
        </section>

        {/* Right: Phone & Google Maps Location */}
        <div className="space-y-6 lg:col-span-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <a
              href={`tel:${PHONE_TEL}`}
              className="group rounded-3xl border border-[#dfe2e7] bg-white p-6 transition-colors hover:border-[#0b0c0e]"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0d0e11] text-white">
                <Phone className="h-4 w-4" />
              </div>
              <p className="mt-4 font-mono text-[10px] tracking-wider text-[#5e6470] uppercase">
                Call Us Directly
              </p>
              <p className="mt-1 font-display text-lg font-bold text-[#0b0c0e] group-hover:underline">
                {PHONE_DISPLAY}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#5e6470]">
                8838016690
              </p>
            </a>

            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="group rounded-3xl border border-[#dfe2e7] bg-white p-6 transition-colors hover:border-[#0b0c0e]"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#f2f3f5] text-[#0b0c0e]">
                <Mail className="h-4 w-4" />
              </div>
              <p className="mt-4 font-mono text-[10px] tracking-wider text-[#5e6470] uppercase">
                Email & Support Hours
              </p>
              <p className="mt-1 truncate font-display text-base font-bold text-[#0b0c0e] group-hover:underline sm:text-lg">
                {SUPPORT_EMAIL}
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-[#5e6470]">
                <Clock className="h-3 w-3" />
                <span>Mon – Sat • 10:00 AM – 7:00 PM IST</span>
              </p>
            </a>
          </div>

          <section className="overflow-hidden rounded-3xl border border-[#dfe2e7] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceef1] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[#0b0c0e]" />
                <div>
                  <h2 className="font-display text-base font-bold text-[#0b0c0e]">
                    Our Location
                  </h2>
                  <p className="font-mono text-[11px] text-[#5e6470]">
                    EINAR™ Apparel Studio • Tamil Nadu, India
                  </p>
                </div>
              </div>

              <a
                href={MAP_OPEN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#d6d9e0] px-3.5 text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
              >
                <span>Open Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="relative h-72 w-full bg-[#eceef1] sm:h-80">
              <iframe
                title="EINAR Location on Google Maps"
                src={MAP_EMBED_URL}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full border-0 grayscale-[20%]"
                allowFullScreen
              />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
