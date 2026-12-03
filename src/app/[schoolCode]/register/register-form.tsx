"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { submitWithoutReset } from "@/lib/form-submit";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { registerStaff, type RegisterState } from "./actions";

export type RegisterTexts = Record<
  | "code" | "codeHint" | "prefix" | "firstName" | "lastName" | "position" | "username" | "usernameHint"
  | "password" | "phone" | "email" | "consent" | "submit" | "toLogin",
  string
>;

const box =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base outline-none transition focus:border-[var(--brand,#1d4ed8)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--brand,#1d4ed8)_25%,transparent)] dark:border-zinc-700 dark:bg-zinc-900";

export function RegisterForm({ schoolCode, texts, prefixes, positions }: { schoolCode: string; texts: RegisterTexts; prefixes: readonly string[]; positions: readonly string[] }) {
  const [state, action, pending] = useActionState<RegisterState, FormData>(registerStaff, {});
  const [show, setShow] = useState(false);
  const v = state.values ?? {};
  const loginHref = `/${schoolCode}/login`;

  if (state.ok)
    return (
      <div className="flex flex-col items-center gap-4 py-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          <AppIcon name="check" className="h-7 w-7" />
        </span>
        <p role="status" className="text-base">{state.ok}</p>
        <Link href={loginHref} className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand,#1d4ed8)] px-4 py-2.5 font-semibold text-[var(--brand-fg,#fff)] hover:brightness-110">
          <AppIcon name="login" className="h-5 w-5" /> {texts.toLogin}
        </Link>
      </div>
    );

  const field = (name: string, text: string, opts: { icon?: IconName; type?: string; required?: boolean; hint?: string; list?: string; auto?: string; max?: number; span?: boolean } = {}) => (
    <label className={`flex flex-col gap-1.5 text-sm font-medium ${opts.span ? "sm:col-span-2" : ""}`}>
      {text}
      <span className="relative">
        {opts.icon && <AppIcon name={opts.icon} className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />}
        <input
          key={`${name}-${v[name] ?? ""}`}
          name={name}
          type={opts.type ?? "text"}
          required={opts.required}
          defaultValue={v[name] ?? ""}
          list={opts.list}
          autoComplete={opts.auto}
          maxLength={opts.max ?? 80}
          className={`${box} ${opts.icon ? "pl-10" : ""}`}
        />
      </span>
      {opts.hint && <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">{opts.hint}</span>}
    </label>
  );

  return (
    <form onSubmit={submitWithoutReset(action)} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      {/* honeypot — hidden from people and screen readers */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {field("code", texts.code, { icon: "key", required: true, hint: texts.codeHint, auto: "off", max: 40, span: true })}

      <div className="grid gap-4 sm:col-span-2 sm:grid-cols-[8rem_1fr_1fr]">
        {field("prefix", texts.prefix, { list: "reg-prefixes", auto: "honorific-prefix", max: 30 })}
        {field("firstName", texts.firstName, { required: true, auto: "given-name" })}
        {field("lastName", texts.lastName, { required: true, auto: "family-name" })}
      </div>
      {field("position", texts.position, { required: true, list: "reg-positions", icon: "staff", span: true })}
      {field("phone", texts.phone, { type: "tel", icon: "phone", auto: "tel", max: 30 })}
      {field("email", texts.email, { type: "email", icon: "mail", auto: "email", max: 120 })}
      {field("localId", texts.username, { required: true, icon: "person", hint: texts.usernameHint, auto: "username", max: 40 })}

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {texts.password}
        <span className="relative">
          <AppIcon name="lock" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
          <input name="password" type={show ? "text" : "password"} required minLength={8} maxLength={128} autoComplete="new-password" className={`${box} pl-10 pr-11`} />
          <button
            type="button"
            onClick={() => setShow((x) => !x)}
            aria-pressed={show}
            aria-label={texts.password}
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <AppIcon name={show ? "eyeOff" : "eye"} className="h-5 w-5" />
          </button>
        </span>
      </label>

      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="consent" required className="mt-1 h-4 w-4 accent-[var(--brand,#1d4ed8)]" />
        <span>{texts.consent}</span>
      </label>

      {state.error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2 dark:bg-red-950 dark:text-red-300">
          <AppIcon name="alert" className="h-4 w-4 shrink-0" /> {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="flex items-center justify-center gap-2 rounded-lg bg-[var(--brand,#1d4ed8)] px-4 py-2.5 font-semibold text-[var(--brand-fg,#fff)] shadow-sm transition hover:brightness-110 disabled:opacity-60 sm:col-span-2"
      >
        {pending ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden /> : <AppIcon name="check" className="h-5 w-5" />}
        {texts.submit}
      </button>
      <Link href={loginHref} className="text-center text-sm text-zinc-600 underline-offset-4 hover:underline sm:col-span-2 dark:text-zinc-400">
        {texts.toLogin}
      </Link>

      <datalist id="reg-prefixes">{prefixes.map((p) => <option key={p} value={p} />)}</datalist>
      <datalist id="reg-positions">{positions.map((p) => <option key={p} value={p} />)}</datalist>
    </form>
  );
}
