import { NextRequest, NextResponse } from "next/server";
import { getSchoolByCode } from "@/core/tenant/school";
import { tenantDb } from "@/core/tenant/db";

// Simple in-memory rate limit: max 5 questions per 15 min per IP + school
const BUCKET = new Map<string, number[]>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQ = 5;

function allowRequest(key: string): boolean {
  const now = Date.now();
  const prev = (BUCKET.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (prev.length >= MAX_REQ) {
    BUCKET.set(key, prev);
    return false;
  }
  prev.push(now);
  BUCKET.set(key, prev);
  if (BUCKET.size > 2000) {
    for (const [k, v] of BUCKET) {
      if (!v.some((t) => now - t < WINDOW_MS)) BUCKET.delete(k);
    }
  }
  return true;
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ schoolCode: string }> }) {
  const { schoolCode } = await ctx.params;
  const school = await getSchoolByCode(schoolCode);
  if (!school || school.status === "SUSPENDED") {
    return NextResponse.json({ error: "ไม่พบเว็บไซต์" }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  // Honeypot anti-spam: bots fill hidden "website" field -> silently pretend success
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowRequest(`${school.id}:${ip}`)) {
    return NextResponse.json({ error: "คุณส่งคำถามบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่" }, { status: 429 });
  }

  const question = String(body.question ?? "").trim().slice(0, 300);
  if (question.length < 8) {
    return NextResponse.json({ error: "กรุณาพิมพ์คำถามอย่างน้อย 8 ตัวอักษร" }, { status: 400 });
  }

  const category = String(body.category ?? "ทั่วไป").trim().slice(0, 60) || "ทั่วไป";
  const askedByName = String(body.askedByName ?? "").trim().slice(0, 80) || null;

  await tenantDb(school.id).schoolFaq.create({
    data: {
      schoolId: school.id,
      category,
      question,
      answer: null,
      status: "PENDING",
      askedByName,
      pinned: false,
      sortOrder: 999,
      shareWithChildren: false,
    },
  });

  return NextResponse.json({ ok: true });
}
