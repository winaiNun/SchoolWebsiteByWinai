import Link from "next/link";
import type { Metadata } from "next";
import { NetworkCanvas } from "@/components/landing/network-canvas";
import { RegisterCard } from "@/components/landing/register-card";
import { ParallaxImage, ParallaxLayer, ScrollReveal, SpotlightCard } from "@/components/landing/parallax-motion";

export const metadata: Metadata = {
  title: "EduNexus — แพลตฟอร์มเครือข่ายเว็บไซต์สถานศึกษา เขตพื้นที่ และองค์กรยุคดิจิทัล",
  description:
    "เชื่อมโยงโรงเรียน สำนักงานเขตพื้นที่การศึกษา คลังสื่อ ศูนย์ประเมิน สมศ./ITA และงานวิชาการไว้ในเครือข่ายเดียว ปลอดภัยด้วย PostgreSQL RLS",
};

const ECOSYSTEM_CARDS = [
  {
    tag: "SCHOOL",
    title: "เว็บไซต์โรงเรียนครบวงจร",
    desc: "ข่าวประชาสัมพันธ์ แกลเลอรี สไลด์ 6 เอฟเฟกต์ คลังสื่อ ศูนย์ประเมิน สมศ. พร้อมฐานข้อมูลนักเรียน DMC และแผนต่อยอดเช็คชื่อ-ออก ปพ.",
    accent: "from-sky-500/20 to-blue-600/5 border-sky-400/25",
    dot: "bg-sky-400",
    href: "/1000000001",
    cta: "ชมเว็บโรงเรียนตัวอย่าง",
  },
  {
    tag: "EDUCATION AREA",
    title: "สำนักงานเขตพื้นที่ (สพท.)",
    desc: "เชื่อมข่าวจากโรงเรียนในสังกัดขึ้นเว็บเขตพื้นที่อัตโนมัติ พร้อมระบบอนุมัติข่าว ทำเนียบโรงเรียนในสังกัด และศูนย์ ITA ระดับเขต",
    accent: "from-teal-500/20 to-emerald-600/5 border-teal-400/25",
    dot: "bg-teal-400",
    href: "/sao-demo1",
    cta: "ชมเว็บเขตพื้นที่ตัวอย่าง",
  },
  {
    tag: "ORGANIZATION",
    title: "องค์กร / หน่วยงาน / มูลนิธิ",
    desc: "ปรับเมนูและคำเรียกอัตโนมัติให้เหมาะกับองค์กร พร้อมคลังเอกสารไร้กระดาษ (Paperless) เชื่อม Google Drive ค้นหาและดาวน์โหลดทันที",
    accent: "from-indigo-500/20 to-violet-600/5 border-indigo-400/25",
    dot: "bg-indigo-400",
    href: "/org-edufound",
    cta: "ชมเว็บองค์กรตัวอย่าง",
  },
  {
    tag: "PORTFOLIO",
    title: "พอร์ตโฟลิโอครูและผู้บริหาร",
    desc: "สร้างเว็บส่วนตัวโชว์ผลงาน วPA นวัตกรรมการสอน บทความ และคลังสื่อการเรียนรู้ที่แชร์ให้เพื่อนครูและนักเรียนเข้าถึงได้ง่าย",
    accent: "from-amber-500/20 to-orange-600/5 border-amber-400/25",
    dot: "bg-amber-400",
    href: "/kru-winai",
    cta: "ชมพอร์ตโฟลิโอตัวอย่าง",
  },
] as const;

const FEATURES = [
  {
    icon: "✦",
    title: "เชื่อมข่าวโรงเรียน ↔ เขตพื้นที่อัตโนมัติ",
    desc: "โรงเรียนติ๊กส่งข่าวจากหลังบ้านเพียงคลิกเดียว ข่าวเข้าคิวให้เขตพื้นที่ตรวจสอบและขึ้นหน้าเว็บเขตฯ พร้อมเครดิตโรงเรียนทันที",
  },
  {
    icon: "◈",
    title: "ศูนย์ประเมิน สมศ. / ITA + Google Drive ไร้กระดาษ",
    desc: "จัดหมวดมาตรฐาน-ตัวชี้วัด ฝังโฟลเดอร์ Google Drive เปิดดูโฟลเดอร์ย่อยและค้นหาไฟล์ได้บนหน้าเว็บโดยไม่ต้องอัปโหลดซ้ำ",
  },
  {
    icon: "◉",
    title: "แบนเนอร์สไลด์ 6 เอฟเฟกต์ระดับภาพยนตร์",
    desc: "รองรับ Ken Burns, Curtain, Depth 3D, Blur Focus, Smart Gradient ตามมุมข้อความ และรองรับวิดีโอสั้น + มือถือเต็มรูปแบบ",
  },
  {
    icon: "⬢",
    title: "คลังสื่อการเรียนรู้ 2 ชั้น (ส่วนกลาง + โรงเรียน)",
    desc: "ดึงสื่อคุณภาพจากคลังส่วนกลางมาโชว์บนเว็บโรงเรียนได้ทันที พร้อมระบบอนุมัติสื่อครู ยอดเข้าชม ยอดถูกใจ และปักหมุด",
  },
  {
    icon: "⬡",
    title: "ปลอดภัยระดับฐานข้อมูล (PostgreSQL RLS + PDPA)",
    desc: "แยกข้อมูลทุกโรงเรียนและทุกหน่วยงานขาดจากกันในระดับฐานข้อมูล รองรับหลายร้อยหน่วยงานบนแพลตฟอร์มเดียวอย่างมั่นใจ",
  },
  {
    icon: "◎",
    title: "พร้อมต่อยอดงานทะเบียน เช็คชื่อ และออก ปพ.",
    desc: "มีฐานข้อมูลนักเรียน ปีการศึกษา และนำเข้า DMC ในตัว พร้อมขยายสู่ระบบเช็คชื่อรายวัน วัดผล และออก ปพ.1 / ปพ.6 / ปพ.7",
  },
] as const;

const LIVE_DEMOS = [
  {
    badge: "โรงเรียน",
    title: "โรงเรียนตัวอย่าง (2,567 คน)",
    subtitle: "สไลด์ Ken Burns · งานวิชาการ & ตารางสอน · คลังสื่อ · สมศ.",
    href: "/1000000001",
  },
  {
    badge: "เขตพื้นที่ (สพท.)",
    title: "สพป.ตัวอย่าง เขต 1",
    subtitle: "เชื่อมข่าวโรงเรียนในสังกัด · ทำเนียบโรงเรียน · คำสั่ง/E-Service เขตฯ",
    href: "/sao-demo1",
  },
  {
    badge: "องค์กร / มูลนิธิ",
    title: "มูลนิธิ EduFound Thailand",
    subtitle: "ศูนย์โครงการและทุนสนับสนุน · ประกาศ/ระเบียบ · คลังรายงานโปร่งใส",
    href: "/org-edufound",
  },
  {
    badge: "พอร์ตโฟลิโอ วPA",
    title: "ครูนวัตกร วินัย พัฒนาการสอน",
    subtitle: "แฟ้มสะสมงาน วPA 3 ด้าน · คลังสื่อนวัตกรรม · เกียรติบัตร & วิทยากร",
    href: "/kru-winai",
  },
] as const;

export default function PlatformLandingPage() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-slate-950 text-slate-100 selection:bg-sky-400/30 selection:text-sky-200">
      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 via-cyan-400 to-indigo-500 p-[1.5px] shadow-lg shadow-sky-500/25">
              <span className="flex h-full w-full items-center justify-center rounded-full bg-slate-950">
                <svg viewBox="0 0 28 28" className="h-5 w-5" fill="none" aria-hidden>
                  <circle cx="14" cy="14" r="10" stroke="url(#en-ring)" strokeWidth="1.5" strokeDasharray="3 3" />
                  <circle cx="14" cy="14" r="3.2" fill="#38bdf8" />
                  <circle cx="14" cy="4.5" r="2.2" fill="#2dd4bf" />
                  <circle cx="22.2" cy="18.8" r="2.2" fill="#818cf8" />
                  <circle cx="5.8" cy="18.8" r="2.2" fill="#38bdf8" />
                  <path d="M14 6.7V10.8M16.8 15.6L20.3 17.7M11.2 15.6L7.7 17.7" stroke="#7dd3fc" strokeWidth="1.3" strokeLinecap="round" />
                  <defs>
                    <linearGradient id="en-ring" x1="4" y1="4" x2="24" y2="24">
                      <stop stopColor="#38bdf8" />
                      <stop offset="1" stopColor="#818cf8" />
                    </linearGradient>
                  </defs>
                </svg>
              </span>
            </span>
            <span className="flex flex-col leading-none">
              <span className="bg-gradient-to-r from-white via-sky-200 to-teal-200 bg-clip-text text-lg font-extrabold tracking-tight text-transparent">
                EduNexus
              </span>
              <span className="text-[10px] font-medium tracking-wide text-slate-400">CONNECTED EDUCATION NETWORK</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
            <a href="#story" className="transition hover:text-white">
              ภาพรวมเครือข่าย
            </a>
            <a href="#ecosystem" className="transition hover:text-white">
              4-in-1
            </a>
            <a href="#features" className="transition hover:text-white">
              จุดเด่นระบบ
            </a>
            <a href="#demos" className="transition hover:text-white">
              ตัวอย่างจริง
            </a>
            <Link href="/admin" className="transition hover:text-sky-300">
              แอดมินกลาง
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/1000000001/login"
              className="hidden rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/30 hover:bg-white/5 sm:inline-flex"
            >
              เข้าสู่ระบบ
            </Link>
            <a
              href="#register"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-400 via-cyan-400 to-teal-300 px-4 py-2 text-xs font-bold text-slate-950 shadow-md shadow-sky-500/25 transition hover:brightness-110 sm:px-5 sm:text-sm"
            >
              Register <span aria-hidden>→</span>
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section: Fixed-Background Campus Parallax + Mouse-Following Circular Network */}
      <section
        className="relative isolate flex min-h-[86vh] w-full items-center justify-center overflow-hidden border-b border-white/10 bg-cover bg-center lg:bg-fixed"
        style={{ backgroundImage: "url('/landing/network-campus.jpg')" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-20 bg-gradient-to-b from-slate-950/88 via-slate-950/75 to-slate-950"
        />

        {/* Mouse-reactive circular network canvas (clean glowing circles, no overlapping text) */}
        <NetworkCanvas />

        <div className="relative z-10 mx-auto w-full max-w-4xl px-4 py-20 text-center sm:px-6 lg:py-28">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-slate-950/65 px-4 py-1.5 text-xs font-semibold text-sky-200 backdrop-blur-md">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-teal-300" />
            ขยับเมาส์ คลิก หรือเลื่อนหน้าจอลง เพื่อสัมผัสการเชื่อมโยงเครือข่าย
          </div>

          <h1 className="mx-auto mt-6 max-w-4xl text-3xl font-extrabold leading-[1.25] tracking-tight text-white sm:text-5xl sm:leading-[1.2] lg:text-6xl lg:leading-[1.18]">
            เชื่อมทุก{" "}
            <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-teal-300 bg-clip-text text-transparent">
              โรงเรียนและเขตพื้นที่
            </span>
            <br className="hidden sm:inline" /> ไว้ในเครือข่ายดิจิทัลเดียว
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-lg">
            <strong className="text-white">EduNexus</strong> แพลตฟอร์มเว็บไซต์และระบบบริหารการศึกษาแบบ Multi-Tenant
            รวมเว็บโรงเรียน, สำนักงานเขตพื้นที่ (สพท.), องค์กร, พอร์ตโฟลิโอ, คลังสื่อ, ศูนย์ประเมิน สมศ./ITA ไร้กระดาษ
            และงานวิชาการไว้ในแกนเดียว
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#register"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-400 via-cyan-400 to-teal-300 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-xl shadow-sky-500/30 transition hover:scale-[1.03] hover:brightness-110 sm:px-8 sm:text-base"
            >
              สมัครใช้งาน (Register) <span aria-hidden>→</span>
            </a>
            <Link
              href="/1000000001"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/55 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition hover:border-sky-300/50 hover:bg-white/15"
            >
              ชมเว็บโรงเรียนตัวอย่าง
            </Link>
            <Link
              href="/sao-demo1"
              className="inline-flex items-center gap-2 rounded-full border border-teal-400/35 bg-teal-500/15 px-5 py-3.5 text-sm font-semibold text-teal-200 backdrop-blur-md transition hover:bg-teal-500/25"
            >
              ชมเว็บเขตพื้นที่ (สพท.)
            </Link>
            <Link
              href="/org-edufound"
              className="inline-flex items-center gap-2 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-5 py-3.5 text-sm font-semibold text-indigo-200 backdrop-blur-md transition hover:bg-indigo-500/25"
            >
              ชมเว็บองค์กร
            </Link>
            <Link
              href="/kru-winai"
              className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/15 px-5 py-3.5 text-sm font-semibold text-amber-200 backdrop-blur-md transition hover:bg-amber-500/25"
            >
              ชมพอร์ตโฟลิโอ
            </Link>
          </div>

          {/* Trust metrics */}
          <div className="mx-auto mt-14 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { value: "4-in-1", label: "โรงเรียน · เขตฯ · องค์กร · พอร์ตฯ" },
              { value: "100% RLS", label: "แยกฐานข้อมูลปลอดภัยทุกหน่วยงาน" },
              { value: "2-Way Sync", label: "เชื่อมข่าวโรงเรียน ↔ เขตพื้นที่" },
              { value: "Paperless", label: "เชื่อม Google Drive ตรวจ สมศ./ITA" },
            ].map((m) => (
              <div
                key={m.value}
                className="rounded-2xl border border-white/10 bg-slate-950/70 px-3 py-3.5 backdrop-blur-md"
              >
                <p className="bg-gradient-to-r from-sky-300 to-teal-200 bg-clip-text text-lg font-extrabold text-transparent sm:text-xl">
                  {m.value}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">{m.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PARALLAX CHAPTER 1: Left <-> Right Slide-in (District <-> School Network) */}
      <section id="story" className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <ScrollReveal direction="right" className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-3xl border border-sky-400/20 bg-slate-900 p-2 shadow-2xl shadow-sky-950/60">
              <ParallaxImage
                src="/landing/network-campus.jpg"
                alt="เครือข่ายเชื่อมโยงโรงเรียนกับสำนักงานเขตพื้นที่การศึกษา"
                speed={0.16}
                className="aspect-[16/10] w-full rounded-2xl"
              />
              <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-2xl border border-teal-400/30 bg-slate-950/85 px-4 py-3 backdrop-blur-xl sm:inset-x-6 sm:bottom-6 sm:max-w-sm">
                <p className="flex items-center gap-2 text-xs font-bold text-teal-300">
                  <span className="h-2 w-2 rounded-full bg-teal-400" /> เชื่อมข่าวโรงเรียน → เขตพื้นที่
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                  ติ๊กส่งข่าวจากโรงเรียน → แอดมินเขตฯ กดอนุมัติ → ขึ้นหน้าเว็บเขตฯ ทันที
                </p>
              </div>
            </div>
          </ScrollReveal>

          <ScrollReveal direction="left" delay={120} className="space-y-5 lg:col-span-5">
            <span className="inline-block rounded-full bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-300 ring-1 ring-sky-400/30">
              01 · DISTRICT &amp; SCHOOL NETWORK
            </span>
            <h2 className="text-2xl font-extrabold leading-snug text-white sm:text-4xl sm:leading-tight">
              โรงเรียนกับเขตพื้นที่ เชื่อมข้อมูลถึงกันในคลิกเดียว
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              ลดงานซ้ำซ้อนของครูประชาสัมพันธ์และเจ้าหน้าที่เขตพื้นที่ เมื่อโรงเรียนลงข่าวกิจกรรมสำคัญ สามารถส่งขึ้นเว็บ{" "}
              <strong className="text-white">สำนักงานเขตพื้นที่การศึกษา (สพท.)</strong> พร้อมทำเนียบโรงเรียนในสังกัดที่อัปเดตสถิติอัตโนมัติ
            </p>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li className="flex items-center gap-2.5">
                <span className="text-teal-300">✦</span> คิวอนุมัติข่าวจากโรงเรียนในหลังบ้านเขตพื้นที่
              </li>
              <li className="flex items-center gap-2.5">
                <span className="text-teal-300">✦</span> หน้าทำเนียบโรงเรียนในสังกัด พร้อมลิงก์เข้าเว็บทุกแห่ง
              </li>
              <li className="flex items-center gap-2.5">
                <span className="text-teal-300">✦</span> แยกหน้าตาและเมนูหลังบ้านอัตโนมัติตามประเภทหน่วยงาน
              </li>
            </ul>
            <div className="pt-2">
              <Link
                href="/sao-demo1"
                className="inline-flex items-center gap-2 rounded-full border border-teal-400/40 bg-teal-500/15 px-5 py-2.5 text-sm font-semibold text-teal-200 transition hover:bg-teal-500/25"
              >
                ลองชมเว็บเขตพื้นที่ตัวอย่าง <span aria-hidden>→</span>
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* PARALLAX CHAPTER 2: Full-Bleed FIXED Background Parallax Window (Paperless Cloud & Google Drive) */}
      <section
        className="relative isolate flex min-h-[68vh] w-full items-center overflow-hidden border-y border-white/10 bg-cover bg-center py-20 lg:bg-fixed lg:py-28"
        style={{ backgroundImage: "url('/landing/paperless-cloud.jpg')" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/92 via-slate-950/75 to-slate-950/40"
        />
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <ScrollReveal direction="right">
            <ParallaxLayer speed={-0.06} className="max-w-xl rounded-3xl border border-teal-400/25 bg-slate-950/75 p-6 shadow-2xl backdrop-blur-xl sm:p-10">
              <span className="inline-block rounded-full bg-teal-500/15 px-3 py-1 text-xs font-bold text-teal-300 ring-1 ring-teal-400/30">
                02 · PAPERLESS HUB &amp; MEDIA LIBRARY
              </span>
              <h2 className="mt-4 text-2xl font-extrabold leading-snug text-white sm:text-4xl sm:leading-tight">
                ตรวจประเมิน สมศ. / ITA และคลังเอกสารไร้กระดาษ
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-200 sm:text-base">
                เชื่อมต่อ <strong className="text-white">Google Drive API</strong> โดยตรง เปิดดูโฟลเดอร์ย่อย ค้นหาชื่อเอกสาร และเรียงลำดับตามเลขมาตรฐานภาษาไทยได้ทันทีบนหน้าเว็บ พร้อม{" "}
                <strong className="text-white">คลังสื่อการเรียนรู้ 2 ชั้น</strong> ที่ดึงสื่อจากส่วนกลางมาใช้ได้ทันที
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/1000000001/hub/onesqa"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-slate-200"
                >
                  ดูศูนย์ประเมิน สมศ. →
                </Link>
                <Link
                  href="/1000000001/resources"
                  className="inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-sky-500/15 px-5 py-2.5 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/25"
                >
                  ดูคลังสื่อการเรียนรู้ →
                </Link>
              </div>
            </ParallaxLayer>
          </ScrollReveal>
        </div>
      </section>

      {/* PARALLAX CHAPTER 3: Reversed Left <-> Right Split (Smart Classroom & Academic Future) */}
      <section className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <ScrollReveal direction="right" className="order-2 space-y-5 lg:order-1 lg:col-span-5">
            <span className="inline-block rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/30">
              03 · SMART ACADEMIC ROADMAP
            </span>
            <h2 className="text-2xl font-extrabold leading-snug text-white sm:text-4xl sm:leading-tight">
              ต่อยอดจากเว็บไซต์ สู่งานทะเบียน เช็คชื่อ และออก ปพ.
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              ด้วยฐานข้อมูลนักเรียน ปีการศึกษา และนำเข้า DMC ที่มีอยู่แล้วในแกนกลาง โรงเรียนสามารถขยายสู่ระบบเช็คชื่อรายวัน
              วัดผลคะแนน ออกเอกสาร ปพ.1 / ปพ.6 / ปพ.7 และ LMS ได้บนระบบเดียวโดยไม่ต้องกรอกรายชื่อนักเรียนซ้ำ
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-semibold">
              {["นำเข้า DMC", "เช็คชื่อรายวัน", "วัดผล & เกรด", "ออก ปพ.1 / ปพ.6 / ปพ.7", "LMS & คลังสื่อ"].map((tag) => (
                <span key={tag} className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-slate-200">
                  {tag}
                </span>
              ))}
            </div>
          </ScrollReveal>

          <ScrollReveal direction="left" delay={120} className="order-1 lg:order-2 lg:col-span-7">
            <div className="relative overflow-hidden rounded-3xl border border-amber-400/20 bg-slate-900 p-2 shadow-2xl shadow-slate-950/70">
              <ParallaxImage
                src="/landing/smart-classroom.jpg"
                alt="ห้องเรียนอัจฉริยะและระบบวิชาการครบวงจร"
                speed={0.16}
                className="aspect-[16/10] w-full rounded-2xl"
              />
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 4-in-1 Connected Ecosystem with Spotlight + ScrollReveal */}
      <section id="ecosystem" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <ScrollReveal className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-sky-400">CONNECTED ECOSYSTEM</p>
          <h2 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
            ระบบเดียว รองรับครบ 4 รูปแบบหน่วยงาน
          </h2>
          <p className="mt-3 text-slate-400">
            ปรับเมนูและฟีเจอร์อัตโนมัติตามประเภทองค์กร พร้อมเชื่อมโยงข่าวสารและสื่อการเรียนรู้ถึงกันได้จริง
          </p>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {ECOSYSTEM_CARDS.map((card, i) => (
            <ScrollReveal key={card.tag} delay={i * 90}>
              <SpotlightCard
                className={`h-full rounded-3xl border bg-gradient-to-b p-6 transition hover:-translate-y-1 ${card.accent}`}
              >
                <div className="flex h-full flex-col">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${card.dot}`} />
                    <span className="text-[11px] font-bold tracking-wider text-slate-300">{card.tag}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-white">{card.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-300">{card.desc}</p>
                  {card.href.startsWith("#") ? (
                    <a
                      href={card.href}
                      className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:underline"
                    >
                      {card.cta} <span aria-hidden>→</span>
                    </a>
                  ) : (
                    <Link
                      href={card.href}
                      className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:underline"
                    >
                      {card.cta} <span aria-hidden>→</span>
                    </Link>
                  )}
                </div>
              </SpotlightCard>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Flagship Features */}
      <section id="features" className="border-y border-white/10 bg-slate-900/40 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <ScrollReveal className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-300">PLATFORM CAPABILITIES</p>
            <h2 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
              ครบเครื่องตั้งแต่หน้าบ้านสวยงาม จนถึงหลังบ้านระดับองค์กร
            </h2>
          </ScrollReveal>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <ScrollReveal key={f.title} delay={(i % 3) * 90}>
                <SpotlightCard className="h-full rounded-3xl border border-white/10 bg-slate-950/75 p-6 transition hover:border-sky-400/35">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/15 text-lg text-sky-300 ring-1 ring-sky-400/25">
                    {f.icon}
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
                </SpotlightCard>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* Live Demo Strip */}
      <section id="demos" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <ScrollReveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-sky-400">LIVE INTERACTIVE DEMO</p>
            <h2 className="mt-2 text-3xl font-extrabold text-white">ทดลองเปิดชมระบบจริงได้ทันที</h2>
          </div>
          <Link href="/admin" className="text-sm font-medium text-sky-300 hover:underline">
            เปิดหน้าแอดมินแพลตฟอร์มกลาง (/admin) →
          </Link>
        </ScrollReveal>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LIVE_DEMOS.map((d, i) => (
            <ScrollReveal key={d.href} delay={i * 80}>
              <Link
                href={d.href}
                className="group flex h-full flex-col rounded-2xl border border-white/10 bg-slate-900/60 p-5 transition hover:-translate-y-1 hover:border-sky-400/40 hover:bg-slate-900"
              >
                <span className="w-fit rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
                  {d.badge}
                </span>
                <h3 className="mt-3 font-bold text-white group-hover:text-sky-300">{d.title}</h3>
                <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-400">{d.subtitle}</p>
                <span className="mt-4 text-xs font-semibold text-teal-300">เปิดดูหน้าจริง ↗</span>
              </Link>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Register Section */}
      <section id="register" className="relative isolate overflow-hidden border-t border-white/10 py-20">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-sky-950/40 via-slate-950 to-slate-950"
        />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <ScrollReveal direction="right" className="space-y-5 lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-300">GET STARTED</p>
            <h2 className="text-3xl font-extrabold leading-tight text-white sm:text-4xl">
              พร้อมยกระดับโรงเรียนและเขตพื้นที่ของคุณหรือยัง?
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              สมัครใช้งานวันนี้เพื่อเปิดพื้นที่เว็บไซต์โรงเรียนหรือสำนักงานเขตพื้นที่การศึกษาของคุณ
              พร้อมทีมงานช่วยตั้งค่าเริ่มต้น เชื่อมโยงโดเมน และนำเข้าข้อมูลให้พร้อมใช้งานจริง
            </p>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-500/20 text-xs text-teal-300">✓</span>
                เปิดเว็บไซต์พร้อมใช้ภายใน 24 ชั่วโมง
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-500/20 text-xs text-teal-300">✓</span>
                รองรับโดเมนโรงเรียนเอง (.ac.th / .go.th) และโหมดมืด
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-500/20 text-xs text-teal-300">✓</span>
                อัปเดตฟีเจอร์ใหม่อัตโนมัติทุกหน่วยงานพร้อมกัน
              </li>
            </ul>
          </ScrollReveal>

          <ScrollReveal direction="left" className="lg:col-span-7">
            <RegisterCard />
          </ScrollReveal>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-slate-950 py-8 text-xs text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <p>© 2569 EduNexus — แพลตฟอร์มเครือข่ายเว็บไซต์สถานศึกษาและองค์กรยุคดิจิทัล</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/1000000001" className="hover:text-white">
              โรงเรียนตัวอย่าง
            </Link>
            <Link href="/sao-demo1" className="hover:text-white">
              เขตพื้นที่ตัวอย่าง
            </Link>
            <Link href="/admin" className="hover:text-white">
              แอดมินกลาง
            </Link>
            <Link href="/api/health" prefetch={false} className="hover:text-white">
              สถานะระบบ
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
