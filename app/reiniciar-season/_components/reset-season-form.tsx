"use client";

import { useState, useTransition } from "react";
import { resetSeasonAction } from "@/app/actions/season-actions";
import { unwrapAction } from "@/lib/actions/result";
import { buttonStyles } from "@/components/ui/button-styles";

const labelClass =
  "flex flex-col gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted";
const inputClass =
  "w-full rounded-xl border-pop border-line bg-surface px-4 py-2.5 text-sm font-medium normal-case tracking-normal text-ink transition-shadow placeholder:text-muted focus:shadow-pop focus:outline-none";

export function ResetSeasonForm() {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    setDone(false);
    startTransition(async () => {
      try {
        await unwrapAction(resetSeasonAction(formData));
        setDone(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erro ao reiniciar.");
      }
    });
  }

  return (
    <form action={handleSubmit} className="pop-card flex max-w-lg flex-col gap-5 p-6">
      <label className={labelClass}>
        Nome da nova season
        <input
          name="seasonName"
          type="text"
          autoComplete="off"
          maxLength={120}
          placeholder="Ex.: Season 2"
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Confirmação (digite exatamente)
        <input
          name="confirm"
          type="text"
          autoComplete="off"
          placeholder="NOVA SEASON"
          className={`${inputClass} font-mono`}
        />
      </label>
      <label className={labelClass}>
        <span>
          Token (obrigatório somente se{" "}
          <code className="font-mono normal-case tracking-normal text-ink">
            SEASON_RESET_SECRET
          </code>{" "}
          estiver no servidor)
        </span>
        <input
          name="token"
          type="password"
          autoComplete="off"
          className={inputClass}
          placeholder="Opcional"
        />
      </label>
      {error ? (
        <p
          className="rounded-xl border-2 border-line bg-tint-red px-3 py-2 text-sm font-medium text-ink"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {done ? (
        <p className="rounded-xl border-2 border-line bg-tint-mint px-3 py-2 text-sm font-medium text-ink">
          Season encerrada e arquivada em /temporadas. Nova season aberta com
          PDLs zerados.
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={buttonStyles({ variant: "destructive", className: "w-fit" })}
      >
        {pending ? "Encerrando…" : "Encerrar season e começar a próxima"}
      </button>
    </form>
  );
}
