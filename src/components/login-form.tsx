"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { AppIcon } from "@/components/icons/registry";

type Props =
  | { mode: "school"; schoolCode: string; redirectTo: string }
  | { mode: "platform"; redirectTo: string };

const input =
  "w-full rounded-lg border border-zinc-300 bg-white py-2.5 pl-10 pr-3 text-base outline-none transition focus:border-[var(--brand,#1d4ed8)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--brand,#1d4ed8)_25%,transparent)] dark:border-zinc-700 dark:bg-zinc-900";

export function LoginForm(props: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const id = String(form.get("id") ?? "").trim();
    const password = String(form.get("password") ?? "");

    const { error } =
      props.mode === "school"
        ? // School comes from the URL: the user types only their local ID (stored lowercase by schoolUsername)
          await authClient.signIn.username({ username: `${props.schoolCode}_${id}`.toLowerCase(), password })
        : await authClient.signIn.email({ email: id, password });

    if (error) {
      setPending(false);
      setError("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
      return;
    }
    router.replace(props.redirectTo);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {props.mode === "school" ? "ชื่อผู้ใช้ / เลขประจำตัว" : "อีเมล"}
        <span className="relative">
          <AppIcon name={props.mode === "school" ? "person" : "mail"} className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
          <input
            name="id"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            type={props.mode === "school" ? "text" : "email"}
            placeholder={props.mode === "school" ? "เช่น admin หรือ 12345" : "you@example.com"}
            className={input}
          />
        </span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        รหัสผ่าน
        <span className="relative">
          <AppIcon name="key" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
          <input name="password" type={showPassword ? "text" : "password"} required autoComplete="current-password" className={`${input} pr-11`} />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
            aria-pressed={showPassword}
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <AppIcon name={showPassword ? "eyeOff" : "eye"} className="h-5 w-5" />
          </button>
        </span>
      </label>
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          <AppIcon name="alert" className="h-4 w-4 shrink-0" /> {error}
        </p>
      )}
      <button
        disabled={pending}
        className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-[var(--brand,#1d4ed8)] px-4 py-2.5 font-semibold text-[var(--brand-fg,#fff)] shadow-sm transition hover:brightness-110 disabled:opacity-60"
      >
        <AppIcon name="login" className="h-5 w-5" />
        {pending ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
      </button>
    </form>
  );
}
