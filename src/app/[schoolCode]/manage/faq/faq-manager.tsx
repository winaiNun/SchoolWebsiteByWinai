"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { saveFaq, deleteFaq, type FaqActionState } from "./actions";
import { FAQ_DEFAULT_CATEGORIES, type FaqStatus } from "@/core/faq/meta";

export type ManagedFaq = {
  id: string;
  category: string;
  question: string;
  answer: string | null;
  status: FaqStatus;
  askedByName: string | null;
  pinned: boolean;
  shareWithChildren: boolean;
  createdAt: string;
};

const field = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export function FaqManager({
  schoolCode,
  isDistrict,
  items,
}: {
  schoolCode: string;
  isDistrict: boolean;
  items: ManagedFaq[];
}) {
  const router = useRouter();
  const pendingItems = items.filter((i) => i.status === "PENDING");
  const [tab, setTab] = useState<"pending" | "all">(pendingItems.length > 0 ? "pending" : "all");
  const [editing, setEditing] = useState<ManagedFaq | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, startTransition] = useTransition();

  const [category, setCategory] = useState<string>(FAQ_DEFAULT_CATEGORIES[0]);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [status, setStatus] = useState<FaqStatus>("PUBLISHED");
  const [pinned, setPinned] = useState(false);
  const [shareWithChildren, setShareWithChildren] = useState(false);

  const [state, action, pending] = useActionState<FaqActionState, FormData>(async (prev, fd) => {
    const res = await saveFaq(prev, fd);
    if (res.ok) {
      router.refresh();
      setEditing(null);
      setShowForm(false);
    }
    return res;
  }, {});

  function startNew() {
    setEditing(null);
    setCategory(FAQ_DEFAULT_CATEGORIES[0]);
    setQuestion("");
    setAnswer("");
    setStatus("PUBLISHED");
    setPinned(false);
    setShareWithChildren(false);
    setShowForm(true);
  }

  function startEdit(it: ManagedFaq) {
    setEditing(it);
    setCategory(it.category);
    setQuestion(it.question);
    setAnswer(it.answer ?? "");
    // When answering a pending visitor question, default to PUBLISHED
    setStatus(it.status === "PENDING" ? "PUBLISHED" : it.status);
    setPinned(it.pinned);
    setShareWithChildren(it.shareWithChildren);
    setShowForm(true);
  }

  const visible = tab === "pending" ? pendingItems : items;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("pending")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === "pending"
                ? "bg-amber-600 text-white"
                : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            }`}
          >
            รอตอบ/รออนุมัติ ({pendingItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("all")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === "all"
                ? "bg-blue-700 text-white"
                : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            }`}
          >
            คำถามทั้งหมด ({items.length})
          </button>
        </div>

        <button
          type="button"
          onClick={startNew}
          className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          + เพิ่มคำถาม-คำตอบ
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={submitWithoutReset(action)}
          className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">
              {editing
                ? editing.status === "PENDING"
                  ? "ตอบและอนุมัติคำถามจากผู้เข้าชม"
                  : "แก้ไขคำถาม-คำตอบ"
                : "เพิ่มคำถามที่พบบ่อย (FAQ)"}
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-xs text-zinc-500 hover:underline">
              ยกเลิก
            </button>
          </div>

          <input type="hidden" name="schoolCode" value={schoolCode} />
          <input type="hidden" name="id" value={editing?.id ?? ""} />
          <input type="hidden" name="pinned" value={pinned ? "true" : "false"} />
          <input type="hidden" name="shareWithChildren" value={shareWithChildren ? "true" : "false"} />

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">หมวดหมู่</span>
              <input
                name="category"
                list="faq-cats"
                maxLength={60}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={field}
              />
              <datalist id="faq-cats">
                {FAQ_DEFAULT_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">สถานะการแสดงผล</span>
              <select name="status" value={status} onChange={(e) => setStatus(e.target.value as FaqStatus)} className={field}>
                <option value="PUBLISHED">เผยแพร่บนหน้าเว็บ</option>
                <option value="PENDING">รอตอบ / รออนุมัติ</option>
                <option value="HIDDEN">ซ่อนไว้ดูเฉพาะหลังบ้าน</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">คำถาม</span>
            <input
              name="question"
              required
              maxLength={300}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="เช่น เปิดรับสมัครนักเรียนใหม่เมื่อไหร่ และต้องเตรียมเอกสารอะไรบ้าง?"
              className={field}
            />
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">คำตอบ</span>
            <textarea
              name="answer"
              rows={4}
              maxLength={4000}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="พิมพ์คำตอบที่ชัดเจนให้ผู้ปกครองและผู้เข้าชมอ่านเข้าใจง่าย…"
              className={field}
            />
          </label>

          <div className="flex flex-wrap items-center gap-5">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
              <span>ปักหมุดไว้บนสุด (แสดงบนหน้าแรกก่อน)</span>
            </label>
            {isDistrict && (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" checked={shareWithChildren} onChange={(e) => setShareWithChildren(e.target.checked)} />
                <span>แชร์คำถาม-คำตอบมาตรฐานนี้ให้โรงเรียนในสังกัดแสดงบนเว็บด้วย</span>
              </label>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              disabled={pending}
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {pending ? "กำลังบันทึก…" : "บันทึก"}
            </button>
            {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
            {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
          </div>
        </form>
      )}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
          {tab === "pending" ? "ไม่มีคำถามจากผู้เข้าชมที่รอตอบ" : "ยังไม่มีรายการคำถาม-คำตอบ"}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {visible.map((it) => (
            <div
              key={it.id}
              className="flex flex-col gap-2 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {it.category}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 font-semibold ${
                    it.status === "PUBLISHED"
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : it.status === "PENDING"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  {it.status === "PUBLISHED" ? "เผยแพร่แล้ว" : it.status === "PENDING" ? "รอตอบ/รออนุมัติ" : "ซ่อน"}
                </span>
                {it.pinned && (
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                    ปักหมุด
                  </span>
                )}
                {it.shareWithChildren && (
                  <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                    แชร์ทั้งเขต
                  </span>
                )}
                {it.askedByName && <span className="text-zinc-500">ถามโดย: {it.askedByName}</span>}
              </div>

              <p className="font-semibold text-zinc-900 dark:text-zinc-100">{it.question}</p>
              {it.answer ? (
                <p className="line-clamp-2 whitespace-pre-line text-sm text-zinc-600 dark:text-zinc-400">{it.answer}</p>
              ) : (
                <p className="text-xs italic text-amber-700 dark:text-amber-400">ยังไม่ได้ตอบคำถามนี้</p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => startEdit(it)}
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {it.status === "PENDING" ? "ตอบ & อนุมัติ" : "แก้ไข"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!confirm("ลบคำถามนี้ใช่หรือไม่?")) return;
                    startTransition(async () => {
                      await deleteFaq(schoolCode, it.id);
                      router.refresh();
                    });
                  }}
                  className="ml-auto rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  ลบ
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
