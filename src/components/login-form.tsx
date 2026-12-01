"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

type Props =
  | { mode: "school"; schoolCode: string; redirectTo: string }
  | { mode: "platform"; redirectTo: string };

export function LoginForm(props: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const id = String(form.get("id") ?? "").trim();
    const password = String(form.get("password") ?? "");

    const { error } =
      props.mode === "school"
        ? // School comes from the URL: the user types only their local ID
          await authClient.signIn.username({ username: `${props.schoolCode}_${id}`, password })
        : await authClient.signIn.email({ email: id, password });

    setPending(false);
    if (error) {
      setError("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
      return;
    }
    router.replace(props.redirectTo);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        {props.mode === "school" ? "ชื่อผู้ใช้ / เลขประจำตัว" : "อีเมล"}
        <input
          name="id"
          required
          autoComplete="username"
          type={props.mode === "school" ? "text" : "email"}
          className="rounded-md border border-zinc-300 px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        รหัสผ่าน
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="rounded-md border border-zinc-300 px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        disabled={pending}
        className="mt-2 rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60"
      >
        {pending ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
      </button>
    </form>
  );
}
