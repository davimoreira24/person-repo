"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  linkPlayerRiotIdAction,
  refreshPlayerRiotStatsAction,
} from "@/app/actions/player-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link2, RefreshCw } from "lucide-react";

type ProfileRiotActionsProps = {
  playerId: number;
  hasRiotId: boolean;
};

export function ProfileRiotActions({
  playerId,
  hasRiotId,
}: ProfileRiotActionsProps) {
  const router = useRouter();
  const [showLink, setShowLink] = useState(false);
  const [riotIdInput, setRiotIdInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleLink = () => {
    setError(null);
    startTransition(async () => {
      const result = await linkPlayerRiotIdAction({
        playerId,
        riotId: riotIdInput.trim(),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setShowLink(false);
      setRiotIdInput("");
      router.refresh();
    });
  };

  const handleRefresh = () => {
    setError(null);
    startTransition(async () => {
      const result = await refreshPlayerRiotStatsAction(playerId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <div className="flex flex-wrap justify-center gap-2">
        {hasRiotId ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleRefresh}
            className="gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
            Atualizar stats Riot
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => setShowLink((v) => !v)}
            className="gap-1.5"
          >
            <Link2 className="h-3.5 w-3.5" />
            Vincular Riot ID
          </Button>
        )}
      </div>

      {showLink ? (
        <div className="flex flex-col gap-2 rounded-xl border-2 border-line bg-tint-lilac p-3 text-left shadow-pop-sm">
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-ink/70">
            Riot ID
          </span>
          <Input
            placeholder="Nome#TAG"
            value={riotIdInput}
            onChange={(e) => setRiotIdInput(e.target.value)}
            disabled={isPending}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowLink(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleLink}
              disabled={isPending || riotIdInput.trim().length < 5}
            >
              {isPending ? "Buscando..." : "Salvar"}
            </Button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="rounded-lg border-2 border-line bg-tint-red px-3 py-1.5 text-center text-xs font-semibold text-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}
