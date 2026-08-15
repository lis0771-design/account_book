"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import type { Expense } from "./types";

function today() {
  return new Date().toISOString().slice(0, 10);
}

function formatAmount(amount: number) {
  return amount.toLocaleString("ko-KR");
}

export default function ExpenseBook() {
  const supabase = useMemo(() => createClient(), []);
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadExpenses() {
    const { data, error: fetchError } = await supabase
      .from("expenses")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError("지출 내역을 불러오지 못했습니다.");
      return;
    }

    setExpenses(data ?? []);
  }

  useEffect(() => {
    async function fetchExpenses() {
      setLoading(true);
      await loadExpenses();
      setLoading(false);
    }

    fetchExpenses();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedAmount = Number(amount.replace(/,/g, ""));
    if (!date || !description.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      return;
    }

    setSaving(true);
    setError("");

    const { data, error: insertError } = await supabase
      .from("expenses")
      .insert({
        date,
        amount: parsedAmount,
        description: description.trim(),
      })
      .select("*")
      .single();

    if (insertError) {
      console.error("expenses insert failed", insertError);
      const isRls =
        insertError.code === "42501" ||
        /row-level security|permission denied/i.test(insertError.message);
      setError(
        isRls
          ? "저장이 Supabase 보안 정책(RLS)에 막혔습니다. SQL Editor에서 INSERT 정책을 추가해 주세요."
          : `지출을 저장하지 못했습니다. ${insertError.message}`,
      );
      setSaving(false);
      return;
    }

    if (data) {
      setExpenses((prev) => [data, ...prev.filter((item) => item.id !== data.id)]);
    } else {
      await loadExpenses();
    }

    setAmount("");
    setDescription("");
    setDate(today());
    setSaving(false);
  }

  async function handleDelete(expense: Expense) {
    if (!confirm(`"${expense.description}" 내역을 삭제할까요?`)) {
      return;
    }

    setError("");

    const { error: deleteError } = await supabase
      .from("expenses")
      .delete()
      .eq("id", expense.id);

    if (deleteError) {
      console.error("expenses delete failed", deleteError);
      const isRls =
        deleteError.code === "42501" ||
        /row-level security|permission denied/i.test(deleteError.message);
      setError(
        isRls
          ? "삭제가 Supabase 보안 정책(RLS)에 막혔습니다. SQL Editor에서 DELETE 정책을 추가해 주세요."
          : `지출을 삭제하지 못했습니다. ${deleteError.message}`,
      );
      return;
    }

    setExpenses((prev) => prev.filter((item) => item.id !== expense.id));
  }

  const total = expenses.reduce((sum, item) => sum + item.amount, 0);

  const inputClassName =
    "min-h-14 w-full rounded-2xl border-0 bg-white px-4 py-4 text-lg text-neutral-900 outline-none transition-colors duration-200 placeholder:text-neutral-300 hover:bg-[#F7F7F8] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/20 sm:min-h-12 sm:text-base";

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#FAFAFA] text-neutral-900">
      <main className="mx-auto flex w-full max-w-lg min-w-0 flex-1 flex-col px-6 pt-14 sm:px-8 sm:pt-20">
        <header className="mb-12 sm:mb-16">
          <p className="text-sm tracking-[0.18em] text-neutral-400 sm:text-xs">ACCOUNT BOOK</p>
          <h1 className="mt-3 text-[2rem] font-semibold leading-tight tracking-tight text-neutral-900 sm:text-4xl">
            나의 Smart 가계부
          </h1>
          <p className="mt-3 max-w-sm text-base leading-relaxed text-neutral-500 sm:text-[15px]">
            날짜, 금액, 내용을 기록하세요.
          </p>
        </header>

        <div className="mb-12 sm:mb-16">
          <p className="text-sm text-neutral-400 sm:text-[13px]">오늘까지 합계</p>
          <p className="mt-2 font-mono text-4xl font-medium tracking-tight tabular-nums text-neutral-900 sm:text-5xl">
            {formatAmount(total)}
            <span className="ml-1 text-xl font-normal text-neutral-400 sm:text-2xl">원</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full">
          <div className="space-y-8 rounded-3xl bg-[#F0F0F2] p-6 sm:space-y-7 sm:p-8">
            <label className="block">
              <span className="mb-3 block text-[13px] font-medium tracking-wide text-neutral-500">
                날짜
              </span>
              <input
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={inputClassName}
              />
            </label>

            <label className="block">
              <span className="mb-3 block text-[13px] font-medium tracking-wide text-neutral-500">
                금액
              </span>
              <div className="relative">
                <input
                  type="number"
                  required
                  min="1"
                  inputMode="numeric"
                  placeholder="0"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className={`${inputClassName} pr-12 font-mono text-2xl tabular-nums sm:text-xl`}
                />
                <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-base text-neutral-400">
                  원
                </span>
              </div>
            </label>

            <label className="block">
              <span className="mb-3 block text-[13px] font-medium tracking-wide text-neutral-500">
                내용
              </span>
              <input
                type="text"
                required
                lang="ko"
                inputMode="text"
                autoComplete="off"
                placeholder="점심, 교통비"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={`${inputClassName} [ime-mode:active]`}
              />
            </label>
          </div>

          {error && (
            <p className="mt-5 text-sm leading-relaxed text-neutral-500">{error}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="mt-8 min-h-14 w-full rounded-full bg-[#0071E3] px-5 py-4 text-[17px] font-medium text-white transition-colors duration-200 hover:bg-[#0062C4] active:bg-[#0055AB] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#0071E3] sm:min-h-12 sm:text-[15px]"
          >
            {saving ? "저장 중..." : "저장하기"}
          </button>
        </form>

        <section className="mt-16 w-full min-w-0 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
          <h2 className="mb-2 text-[13px] font-medium tracking-wide text-neutral-400">
            지출 내역
          </h2>

          {loading ? (
            <p className="py-16 text-center text-base text-neutral-400">불러오는 중...</p>
          ) : expenses.length === 0 ? (
            <p className="py-16 text-center text-base text-neutral-400">
              아직 저장된 지출이 없습니다.
            </p>
          ) : (
            <ul>
              {expenses.map((expense) => (
                <li
                  key={expense.id}
                  className="-mx-3 flex items-center justify-between gap-4 rounded-2xl px-3 py-4 transition-colors duration-200 hover:bg-white sm:py-5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[17px] text-neutral-900">{expense.description}</p>
                    <p className="mt-1 font-mono text-sm tabular-nums text-neutral-400">
                      {expense.date}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                    <p className="font-mono text-[19px] font-medium tabular-nums tracking-tight text-neutral-900">
                      -{formatAmount(expense.amount)}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDelete(expense)}
                      className="min-h-11 min-w-11 rounded-full px-3 text-sm text-neutral-400 transition-colors duration-200 hover:bg-neutral-100 hover:text-neutral-900"
                    >
                      삭제
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
