"use client";

import { useEffect, useState } from "react";

type Opt = { code: number; name: string; postcode?: string | null };

/**
 * Province → district → subdistrict dropdowns; the postcode fills itself.
 * Submits `subdistrictCode` (hidden). Lists load from /api/geo. Reusable on any form.
 */
export function ThaiAddressPicker({
  provinces,
  initial,
  selectClassName = "",
  labels = { province: "จังหวัด", district: "อำเภอ/เขต", subdistrict: "ตำบล/แขวง", postcode: "รหัสไปรษณีย์", choose: "— เลือก —" },
}: {
  provinces: Opt[];
  initial?: { province?: number | null; district?: number | null; subdistrict?: number | null };
  selectClassName?: string;
  labels?: { province: string; district: string; subdistrict: string; postcode: string; choose: string };
}) {
  const [province, setProvince] = useState<number | null>(initial?.province ?? null);
  const [district, setDistrict] = useState<number | null>(initial?.district ?? null);
  const [subdistrict, setSubdistrict] = useState<number | null>(initial?.subdistrict ?? null);
  const [districts, setDistricts] = useState<Opt[]>([]);
  const [subs, setSubs] = useState<Opt[]>([]);

  useEffect(() => {
    if (!province) return;
    let live = true;
    fetch(`/api/geo?province=${province}`)
      .then((r) => r.json())
      .then((d: Opt[]) => live && setDistricts(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [province]);

  useEffect(() => {
    if (!district) return;
    let live = true;
    fetch(`/api/geo?district=${district}`)
      .then((r) => r.json())
      .then((d: Opt[]) => live && setSubs(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [district]);

  const postcode = subs.find((s) => s.code === subdistrict)?.postcode ?? "";
  const field = "flex flex-col gap-1 text-sm";

  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <input type="hidden" name="subdistrictCode" value={subdistrict ?? ""} />
      <label className={field}>
        {labels.province}
        <select
          className={selectClassName}
          value={province ?? ""}
          onChange={(e) => {
            setProvince(e.target.value ? Number(e.target.value) : null);
            setDistrict(null);
            setSubdistrict(null);
            setDistricts([]);
            setSubs([]);
          }}
        >
          <option value="">{labels.choose}</option>
          {provinces.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label className={field}>
        {labels.district}
        <select
          className={selectClassName}
          value={district ?? ""}
          disabled={!province}
          onChange={(e) => {
            setDistrict(e.target.value ? Number(e.target.value) : null);
            setSubdistrict(null);
            setSubs([]);
          }}
        >
          <option value="">{labels.choose}</option>
          {districts.map((d) => (
            <option key={d.code} value={d.code}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <label className={field}>
        {labels.subdistrict}
        <select
          className={selectClassName}
          value={subdistrict ?? ""}
          disabled={!district}
          onChange={(e) => setSubdistrict(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">{labels.choose}</option>
          {subs.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className={field}>
        {labels.postcode}
        <input readOnly value={postcode} tabIndex={-1} className={`${selectClassName} bg-zinc-50 dark:bg-zinc-800`} />
      </label>
    </div>
  );
}
