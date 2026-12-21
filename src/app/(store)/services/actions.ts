"use server";

import { after } from "next/server";
import { db } from "@/lib/db";
import { sendEnquiryEmails } from "@/lib/email";
import { SERVICES } from "@/lib/site-content";

export type EnquiryState = { error?: string; sent?: boolean; values?: Record<string, string> };

// Simple brake on spam: at most 5 enquiries per phone number per hour.
const recent = new Map<string, number[]>();

export async function sendEnquiry(_prev: EnquiryState, formData: FormData): Promise<EnquiryState> {
  const service = String(formData.get("service") ?? "");
  const v = Object.fromEntries(["name", "email", "phone", "eventDate", "location", "message", "website"].map((k) => [k, String(formData.get(k) ?? "").trim()]));
  const fail = (error: string): EnquiryState => ({ error, values: v });
  // "website" is a hidden field people never see; bots fill it in.
  if (v.website) return { sent: true };
  if (service !== "general" && !SERVICES.some((s) => s.slug === service)) return fail("Please choose a service.");
  if (!v.name || !v.phone || !v.message) return fail("Please fill in your name, phone number and message.");
  if (!/^[+\d][\d\s()-]{6,19}$/.test(v.phone)) return fail("Please enter a valid phone number.");
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return fail("Please enter a valid email address, or leave it empty.");
  const now = Date.now();
  const times = (recent.get(v.phone) ?? []).filter((t) => now - t < 3_600_000);
  if (times.length >= 5) return fail("We've received several messages from this number. We'll be in touch soon.");
  recent.set(v.phone, [...times, now]);
  const enquiry = await db.enquiry.create({
    data: {
      service,
      name: v.name.slice(0, 120),
      email: v.email.toLowerCase().slice(0, 200) || null,
      phone: v.phone.slice(0, 30),
      eventDate: v.eventDate.slice(0, 60) || null,
      location: v.location.slice(0, 200) || null,
      message: v.message.slice(0, 3000),
    },
  });
  after(() => sendEnquiryEmails(enquiry));
  return { sent: true };
}
