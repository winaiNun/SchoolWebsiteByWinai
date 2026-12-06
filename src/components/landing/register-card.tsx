"use client";

import { useState } from "react";
import Link from "next/link";

const SITE_OPTIONS = [
  { key: "SCHOOL", label: "โรงเรียน / สถานศึกษา", badge: "ยอดนิยม" },
  { key: "EDUCATION_AREA", label: "สำนักงานเขตพื้นที่ (สพท.)", badge: "เชื่อมโรงเรียน" },
  { key: "ORGANIZATION", label: "องค์กร / หน่วยงาน", badge: "ยืดหยุ่น" },
  { key: "PERSONAL", label: "พอร์ตโฟลิโอ / ครู", badge: "เริ่มต้นไว" },
] as const;

export function RegisterCard() {
  const [siteType, setSiteType] = useState<(typeof SITE_OPTIONS)[number]["key"]>("SCHOOL");
  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [plan, setPlan] = useState("STANDARD");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim() || !contactName.trim() || !phone.trim()) return;
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="rounded-3xl border border-emerald-500/30 bg-emerald-950/40 p-8 text-center text-white backdrop-blur-md">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-2xl text-emerald-300 ring-1 ring-emerald-400/40">
          ✓
        </div>
        <h3 className="mt-4 text-2xl font-bold">รับข้อมูลลงทะเบียนเรียบร้อยแล้ว!</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">
          ขอบคุณคุณ <strong className="text-white">{contactName}</strong> ({orgName}) ทีมงาน <strong className="text-sky-300">EduNexus</strong>{" "}
          จะติดต่อกลับทาง {phone} เพื่อเปิดพื้นที่ใช้งานและตั้งค่าเริ่มต้นให้ทันที
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/1000000001"
            className="rounded-full bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            ลองชมเว็บโรงเรียนตัวอย่าง →
          </Link>
          <Link
            href="/sao-demo1"
            className="rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            ชมเว็บเขตพื้นที่ตัวอย่าง →
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setOrgName("");
              setContactName("");
              setPhone("");
              setEmail("");
            }}
            className="rounded-full px-4 py-2.5 text-sm text-slate-300 hover:text-white"
          >
            ลงทะเบียนเพิ่มอีกหน่วยงาน
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-white/15 bg-slate-900/75 p-6 text-white shadow-2xl backdrop-blur-xl sm:p-8"
    >
      <div className="mb-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/30">
          ● เปิดรับสมัครหน่วยงานนำร่อง
        </span>
        <h3 className="mt-3 text-2xl font-bold">ลงทะเบียนสมัครใช้งาน EduNexus</h3>
        <p className="mt-1 text-sm text-slate-300">
          เลือกประเภทหน่วยงานแล้วกรอกข้อมูลเบื้องต้น พร้อมทดลองใช้งานฟรีและให้คำปรึกษาการย้ายข้อมูล
        </p>
      </div>

      {/* Site type pills */}
      <div className="mb-5">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">ประเภทเว็บไซต์ที่ต้องการเปิดใช้งาน</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {SITE_OPTIONS.map((opt) => {
            const active = siteType === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSiteType(opt.key)}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                  active
                    ? "border-sky-400 bg-sky-500/20 text-white shadow-sm shadow-sky-500/20"
                    : "border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10"
                }`}
              >
                <span className="font-medium">{opt.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    active ? "bg-sky-400 text-slate-950" : "bg-white/10 text-slate-300"
                  }`}
                >
                  {opt.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
          <span className="text-slate-200">ชื่อโรงเรียน / เขตพื้นที่ / หน่วยงาน *</span>
          <input
            required
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder="เช่น โรงเรียนบ้านตัวอย่างวิทยา หรือ สพป.ตัวอย่าง เขต 1"
            className="rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-slate-200">ชื่อผู้ประสานงาน / ตำแหน่ง *</span>
          <input
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="เช่น ครูสมชาย ใจดี (งานเทคโนโลยี)"
            className="rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-slate-200">เบอร์โทรศัพท์ / LINE ID *</span>
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="เช่น 08x-xxx-xxxx"
            className="rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-slate-200">อีเมล (ไม่บังคับ)</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@school.ac.th"
            className="rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-slate-200">แพ็กเกจที่สนใจ</span>
          <select
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            className="rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
          >
            <option value="FREE">Starter — ทดลองใช้งานฟรี</option>
            <option value="STANDARD">School Pro — โรงเรียนครบวงจร + คลังสื่อ + สมศ.</option>
            <option value="DISTRICT">District Network — เขตพื้นที่เชื่อมทุกโรงเรียนในสังกัด</option>
          </select>
        </label>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-sky-400 via-cyan-400 to-teal-300 px-7 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/25 transition hover:brightness-110"
        >
          สมัครใช้งาน (Register) <span aria-hidden>→</span>
        </button>
        <span className="text-xs text-slate-400">ไม่มีค่าใช้จ่ายแอบแฝง · เปิดทดลองใช้ก่อนตัดสินใจ</span>
      </div>
    </form>
  );
}
