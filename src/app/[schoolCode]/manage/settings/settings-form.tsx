"use client";

import { useActionState, useState } from "react";
import { saveSettings, type SettingsState } from "./actions";
import { THEMES, type ThemeKey } from "@/core/site/themes";
import { SECTIONS, type HomeSection } from "@/core/site/sections";
import { FONTS, type FontKey } from "@/core/site/fonts-meta";

const field = "rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

type Values = {
  theme: ThemeKey;
  font: FontKey;
  primaryColor: string;
  motto: string | null;
  about: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  facebookUrl: string | null;
  mapUrl: string | null;
  appShortName: string | null;
  homeSections: HomeSection[];
  logoUrl: string | null;
};

export function SettingsForm({ schoolCode, values }: { schoolCode: string; values: Values }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, {});
  const [sections, setSections] = useState(values.homeSections);
  const [color, setColor] = useState(values.primaryColor);

  const move = (i: number, d: -1 | 1) => {
    const next = [...sections];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setSections(next);
  };

  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <input type="hidden" name="homeSections" value={JSON.stringify(sections)} />

      <Section title="หน้าตาเว็บไซต์">
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(THEMES) as ThemeKey[]).map((k) => (
            <label key={k} className="flex cursor-pointer gap-2 rounded-lg border border-zinc-200 p-3 has-[:checked]:border-blue-600 has-[:checked]:ring-1 has-[:checked]:ring-blue-600 dark:border-zinc-700">
              <input type="radio" name="theme" value={k} defaultChecked={values.theme === k} className="mt-1" />
              <span>
                <span className="block font-medium">{THEMES[k].label}</span>
                <span className="block text-xs text-zinc-500">{THEMES[k].description}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <span>ฟอนต์ของเว็บไซต์</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(FONTS) as FontKey[]).map((k) => (
              <label key={k} className="flex cursor-pointer gap-2 rounded-lg border border-zinc-200 p-3 has-[:checked]:border-blue-600 has-[:checked]:ring-1 has-[:checked]:ring-blue-600 dark:border-zinc-700">
                <input type="radio" name="font" value={k} defaultChecked={values.font === k} className="mt-1" />
                <span style={{ fontFamily: `var(--font-${k}), sans-serif` }}>
                  <span className="block text-lg font-semibold">โรงเรียนของเรา 2569</span>
                  <span className="block text-xs text-zinc-500">{FONTS[k].label} · {FONTS[k].description}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-3 text-sm">
          สีประจำโรงเรียน
          <input type="color" name="primaryColor" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-16 cursor-pointer rounded border border-zinc-300" />
          <code className="text-xs">{color}</code>
        </label>
        <div className="flex flex-col gap-2 text-sm">
          <span>โลโก้ (สี่เหลี่ยมจัตุรัส PNG/JPG ใช้เป็นไอคอนแอปด้วย)</span>
          {values.logoUrl && (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- our own media */}
              <img src={values.logoUrl} alt="" className="h-16 w-16 rounded border object-contain" />
              <label className="flex items-center gap-1">
                <input type="checkbox" name="removeLogo" /> ลบโลโก้
              </label>
            </div>
          )}
          <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" />
        </div>
        <Text name="motto" label="คำขวัญ / ปรัชญา" value={values.motto} />
      </Section>

      <Section title="ส่วนต่าง ๆ ของหน้าแรก (เรียงจากบนลงล่าง)">
        <ul className="flex flex-col gap-1">
          {sections.map((s, i) => (
            <li key={s.type} className="flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700">
              <input
                type="checkbox"
                checked={s.enabled}
                onChange={(e) => setSections(sections.map((x, j) => (j === i ? { ...x, enabled: e.target.checked } : x)))}
                aria-label={`แสดง ${SECTIONS[s.type].label}`}
              />
              <span className="flex-1">{SECTIONS[s.type].label}</span>
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded px-2 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800" aria-label="เลื่อนขึ้น">↑</button>
              <button type="button" disabled={i === sections.length - 1} onClick={() => move(i, 1)} className="rounded px-2 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800" aria-label="เลื่อนลง">↓</button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-zinc-500">ส่วนของระบบย่อยที่ปิดอยู่จะไม่แสดงแม้เลือกไว้ (ตัวลากวางเต็มรูปแบบจะมาในระยะ 5)</p>
      </Section>

      <Section title="เกี่ยวกับโรงเรียน">
        <label className="flex flex-col gap-1 text-sm">
          ประวัติ / วิสัยทัศน์ / พันธกิจ <span className="text-xs text-zinc-500">เว้นบรรทัดว่างเพื่อขึ้นย่อหน้าใหม่</span>
          <textarea name="about" rows={8} defaultValue={values.about ?? ""} className={`${field} text-base`} />
        </label>
      </Section>

      <Section title="ข้อมูลติดต่อ">
        <div className="grid gap-3 sm:grid-cols-2">
          <Text name="address" label="ที่อยู่" value={values.address} />
          <Text name="phone" label="โทรศัพท์" value={values.phone} />
          <Text name="email" label="อีเมล" value={values.email} type="email" />
          <Text name="facebookUrl" label="ลิงก์ Facebook Page" value={values.facebookUrl} type="url" />
          <Text name="mapUrl" label="ลิงก์ Google Maps" value={values.mapUrl} type="url" />
        </div>
      </Section>

      <Section title="แอปบนมือถือ (PWA)">
        <Text name="appShortName" label="ชื่อสั้นใต้ไอคอนแอป (แนะนำไม่เกิน 12 ตัวอักษร)" value={values.appShortName} />
      </Section>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-zinc-200 bg-zinc-50/95 py-3 dark:border-zinc-800 dark:bg-zinc-950/95">
        <button disabled={pending} className="rounded-md bg-blue-700 px-5 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึกการตั้งค่า"}
        </button>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700">{state.ok}</p>}
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <legend className="px-1 font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function Text({ name, label, value, type = "text" }: { name: string; label: string; value: string | null; type?: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input name={name} type={type} defaultValue={value ?? ""} className={field} />
    </label>
  );
}
