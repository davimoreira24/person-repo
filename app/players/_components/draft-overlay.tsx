"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Crown, Loader2, RotateCcw, Shield, Sparkles, Swords, Undo2, X } from "lucide-react";
import type { Player } from "@/lib/db/schema";

/** Pega N índices distintos com `crypto.getRandomValues` (sem repetir). */
function pickDistinctIndexes(total: number, count: number): number[] {
  const out = new Set<number>();
  const buf = new Uint32Array(1);
  while (out.size < count && out.size < total) {
    crypto.getRandomValues(buf);
    out.add(buf[0]! % total);
  }
  return Array.from(out);
}

function pickRandomIndex(total: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0]! % total;
}

type Phase = "captains" | "first-picker" | "drafting" | "ready";

type PickEntry = { team: 1 | 2; playerId: number };

/** Quem comprou ticket de capitão (ordem de compra) entra primeiro; o resto é sorteado. */
function rollCaptains(
  playerList: Player[],
  captainQueue: number[],
): {
  captainOne: Player;
  captainTwo: Player;
} {
  const inLobby = new Set(playerList.map((p) => p.id));
  const prioritized = captainQueue
    .filter((id, i) => inLobby.has(id) && captainQueue.indexOf(id) === i)
    .slice(0, 2)
    .map((id) => playerList.find((p) => p.id === id)!);

  const rest = playerList.filter((p) => !prioritized.includes(p));
  const randomPicks = pickDistinctIndexes(rest.length, 2 - prioritized.length).map(
    (i) => rest[i]!,
  );
  const pair = [...prioritized, ...randomPicks];
  if (pickRandomIndex(2) === 1) pair.reverse();
  return { captainOne: pair[0]!, captainTwo: pair[1]! };
}

export type DraftResult = {
  teamOneIds: number[];
  teamTwoIds: number[];
  captainOneId: number;
  captainTwoId: number;
};

type DraftOverlayProps = {
  players: Player[];
  captainQueue?: number[];
  onCancel: () => void;
  onConfirm: (result: DraftResult) => void;
  isSubmitting?: boolean;
};

export function DraftOverlay({
  players,
  captainQueue = [],
  onCancel,
  onConfirm,
  isSubmitting = false,
}: DraftOverlayProps) {
  const [phase, setPhase] = useState<Phase>("captains");
  const [draftSessionId, setDraftSessionId] = useState(0);
  const [captainOneId, setCaptainOneId] = useState<number | null>(null);
  const [captainTwoId, setCaptainTwoId] = useState<number | null>(null);
  const [firstPicker, setFirstPicker] = useState<1 | 2>(1);
  const [currentPicker, setCurrentPicker] = useState<1 | 2>(1);
  const [team1Ids, setTeam1Ids] = useState<number[]>([]);
  const [team2Ids, setTeam2Ids] = useState<number[]>([]);
  const [pickHistory, setPickHistory] = useState<PickEntry[]>([]);

  const playersById = useMemo(() => {
    const m = new Map<number, Player>();
    for (const p of players) m.set(p.id, p);
    return m;
  }, [players]);

  // Sorteia capitães (mount + "Recomeçar draft").
  useEffect(() => {
    if (players.length !== 10) return;
    setPickHistory([]);
    setPhase("captains");
    const t = window.setTimeout(() => {
      const { captainOne: c1, captainTwo: c2 } = rollCaptains(players, captainQueue);
      setCaptainOneId(c1.id);
      setCaptainTwoId(c2.id);
      setTeam1Ids([c1.id]);
      setTeam2Ids([c2.id]);
      const t2 = window.setTimeout(() => setPhase("first-picker"), 1900);
      return () => clearTimeout(t2);
    }, 700);
    return () => clearTimeout(t);
  }, [players, draftSessionId]);

  // Após capitães prontos, sorteia quem começa.
  useEffect(() => {
    if (phase !== "first-picker") return;
    const t = window.setTimeout(() => {
      const first = pickRandomIndex(2) === 0 ? 1 : 2;
      setFirstPicker(first);
      setCurrentPicker(first);
      const t2 = window.setTimeout(() => setPhase("drafting"), 1700);
      return () => clearTimeout(t2);
    }, 600);
    return () => clearTimeout(t);
  }, [phase, draftSessionId]);

  const captainOne = captainOneId ? playersById.get(captainOneId) ?? null : null;
  const captainTwo = captainTwoId ? playersById.get(captainTwoId) ?? null : null;

  const pickedSet = useMemo(
    () => new Set([...team1Ids, ...team2Ids]),
    [team1Ids, team2Ids],
  );
  const remaining = useMemo(
    () => players.filter((p) => !pickedSet.has(p.id)),
    [players, pickedSet],
  );

  const onPickPlayer = (playerId: number) => {
    if (phase !== "drafting") return;
    if (pickedSet.has(playerId)) return;
    const team = currentPicker;
    if (team === 1) {
      setTeam1Ids((prev) => [...prev, playerId]);
    } else {
      setTeam2Ids((prev) => [...prev, playerId]);
    }
    setPickHistory((prev) => [...prev, { team, playerId }]);

    const nextTeam1Len = team === 1 ? team1Ids.length + 1 : team1Ids.length;
    const nextTeam2Len = team === 2 ? team2Ids.length + 1 : team2Ids.length;
    if (nextTeam1Len === 5 && nextTeam2Len === 5) {
      setPhase("ready");
    } else {
      setCurrentPicker(team === 1 ? 2 : 1);
    }
  };

  const undoLastPick = () => {
    if (isSubmitting || pickHistory.length === 0) return;
    const last = pickHistory[pickHistory.length - 1]!;
    setPickHistory((prev) => prev.slice(0, -1));
    if (last.team === 1) {
      setTeam1Ids((prev) => prev.filter((id) => id !== last.playerId));
    } else {
      setTeam2Ids((prev) => prev.filter((id) => id !== last.playerId));
    }
    setPhase("drafting");
    setCurrentPicker(last.team);
  };

  const resetDraft = () => {
    if (isSubmitting) return;
    const ok = window.confirm(
      "Recomeçar o draft? Novos capitães serão sorteados e todas as escolhas serão zeradas.",
    );
    if (!ok) return;
    setDraftSessionId((n) => n + 1);
  };

  const canUndo =
    pickHistory.length > 0 &&
    (phase === "drafting" || phase === "ready") &&
    !isSubmitting;
  const canReset =
    (phase === "drafting" || phase === "ready") && !isSubmitting;

  const handleConfirm = () => {
    if (!captainOneId || !captainTwoId) return;
    if (team1Ids.length !== 5 || team2Ids.length !== 5) return;
    onConfirm({
      teamOneIds: team1Ids,
      teamTwoIds: team2Ids,
      captainOneId,
      captainTwoId,
    });
  };

  return (
    <motion.div
      key="draft-root"
      className="fixed inset-0 z-[90] flex flex-col bg-paper"
      style={{
        backgroundImage:
          "radial-gradient(rgb(var(--dot) / var(--dot-alpha)) 1.2px, transparent 1.2px)",
        backgroundSize: "18px 18px",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <header className="flex items-center justify-between gap-4 border-b-pop border-line bg-surface px-6 py-3">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 -rotate-6 place-items-center rounded-xl border-2 border-line bg-primary text-pure-white shadow-pop-sm">
            <Swords className="h-4 w-4" />
          </span>
          <span className="font-display text-xl font-extrabold tracking-tight text-ink">
            Modo Draft
          </span>
          {phase === "drafting" ? (
            <span className="pop-chip rotate-2 bg-pop-yellow font-mono tabular-nums text-pure-black">
              {team1Ids.length + team2Ids.length} / 10
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="grid h-9 w-9 place-items-center rounded-xl border-2 border-line bg-surface text-ink shadow-pop-sm transition-[transform,box-shadow,background-color] duration-100 hover:bg-tint-pink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
          aria-label="Cancelar draft"
          disabled={isSubmitting}
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="relative flex flex-1 flex-col overflow-y-auto">
        <AnimatePresence mode="wait">
          {phase === "captains" || phase === "first-picker" ? (
            <CaptainsReveal
              key="captains"
              phase={phase}
              players={players}
              captainOne={captainOne}
              captainTwo={captainTwo}
              firstPicker={firstPicker}
            />
          ) : null}

          {phase === "drafting" || phase === "ready" ? (
            <motion.div
              key="drafting"
              className="flex w-full flex-1 flex-col gap-6 px-4 py-6 sm:px-6"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
            >
              <div className="grid gap-4 lg:grid-cols-2">
                <TeamColumn
                  label="Time 1"
                  accent="primary"
                  captainId={captainOneId}
                  ids={team1Ids}
                  playersById={playersById}
                  isActive={phase === "drafting" && currentPicker === 1}
                  lastPickedId={
                    pickHistory[pickHistory.length - 1]?.team === 1
                      ? pickHistory[pickHistory.length - 1]?.playerId
                      : null
                  }
                />
                <TeamColumn
                  label="Time 2"
                  accent="accent"
                  captainId={captainTwoId}
                  ids={team2Ids}
                  playersById={playersById}
                  isActive={phase === "drafting" && currentPicker === 2}
                  lastPickedId={
                    pickHistory[pickHistory.length - 1]?.team === 2
                      ? pickHistory[pickHistory.length - 1]?.playerId
                      : null
                  }
                />
              </div>

              <div className="pop-card p-4 sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">
                    {phase === "drafting" ? (
                      <>
                        Vez do{" "}
                        <span
                          className={`inline-block -rotate-1 rounded-lg border-2 border-line px-2 text-pure-white ${
                            currentPicker === 1 ? "bg-primary" : "bg-accent"
                          }`}
                        >
                          {currentPicker === 1
                            ? captainOne?.name
                            : captainTwo?.name}
                        </span>{" "}
                        — escolha 1 jogador
                      </>
                    ) : (
                      <>Times completos. Confirme para iniciar a partida.</>
                    )}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-muted">
                      Restantes:{" "}
                      <span className="font-mono tabular-nums text-ink">
                        {remaining.length}
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={undoLastPick}
                      disabled={!canUndo}
                      className="gap-1.5"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Desfazer última
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={resetDraft}
                      disabled={!canReset}
                      className="gap-1.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Recomeçar draft
                    </Button>
                  </div>
                </div>
                {pickHistory.length === 0 && phase === "drafting" ? (
                  <p className="mb-3 text-xs text-muted">
                    Clicou errado? Use{" "}
                    <b className="text-ink">Desfazer última</b> após escolher.
                    Para novos capitães, use{" "}
                    <b className="text-ink">Recomeçar draft</b>.
                  </p>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {remaining.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onPickPlayer(p.id)}
                      disabled={phase !== "drafting" || isSubmitting}
                      className={`group flex items-center gap-3 rounded-pop border-pop border-line bg-surface p-3 text-left shadow-pop-sm transition-[transform,box-shadow,background-color] duration-100 hover:-translate-x-px hover:-translate-y-px hover:shadow-pop ${
                        currentPicker === 1
                          ? "hover:bg-tint-pink"
                          : "hover:bg-tint-lilac"
                      } active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-x-0 disabled:hover:translate-y-0 disabled:hover:shadow-pop-sm`}
                    >
                      <Avatar
                        src={p.photoUrl ?? undefined}
                        alt={p.name}
                        size="md"
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-display font-extrabold text-ink">
                          {p.name}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-muted">
                          Score {p.score}
                        </span>
                      </div>
                    </button>
                  ))}
                  {remaining.length === 0 ? (
                    <div className="col-span-full text-center text-xs font-medium text-muted">
                      Sem jogadores restantes.
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col items-stretch justify-end gap-3 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onCancel}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirm}
                  disabled={
                    phase !== "ready" ||
                    isSubmitting ||
                    team1Ids.length !== 5 ||
                    team2Ids.length !== 5
                  }
                  size="lg"
                  className="min-w-[200px]"
                >
                  {isSubmitting ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Finalizando…
                    </span>
                  ) : (
                    "Confirmar e iniciar"
                  )}
                </Button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

type TeamColumnProps = {
  label: string;
  accent: "primary" | "accent";
  captainId: number | null;
  ids: number[];
  playersById: Map<number, Player>;
  isActive: boolean;
  /** Destaca a última escolha deste time (facilita ver o que o desfazer remove). */
  lastPickedId?: number | null;
};

function TeamColumn({
  label,
  accent,
  captainId,
  ids,
  playersById,
  isActive,
  lastPickedId = null,
}: TeamColumnProps) {
  const accentBg = accent === "primary" ? "bg-tint-pink" : "bg-tint-lilac";
  const accentFill = accent === "primary" ? "bg-primary" : "bg-accent";
  const slots = Array.from({ length: 5 }, (_, i) => ids[i] ?? null);

  return (
    <motion.div
      animate={{
        scale: isActive ? 1.01 : 1,
        rotate: isActive ? (accent === "primary" ? -0.4 : 0.4) : 0,
      }}
      transition={{ duration: 0.35 }}
      className={`rounded-pop border-pop border-line ${accentBg} p-4 transition-shadow sm:p-5 ${
        isActive ? "shadow-pop-lg" : "shadow-pop"
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <span
          className={`inline-block -rotate-2 rounded-lg border-2 border-line px-2.5 py-0.5 font-display text-base font-extrabold tracking-tight text-pure-white shadow-pop-sm ${accentFill}`}
        >
          {label}
        </span>
        {isActive ? (
          <span className="pop-chip rotate-2 bg-pop-yellow text-pure-black">
            <Sparkles className="h-3 w-3" /> Vez deste time
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        {slots.map((id, idx) => {
          const player = id ? playersById.get(id) ?? null : null;
          const isCaptain = id !== null && id === captainId;
          const isLastPick = id !== null && id === lastPickedId;
          return (
            <div
              key={`${label}-slot-${idx}`}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 transition ${
                player
                  ? isLastPick
                    ? "border-2 border-line bg-tint-yellow shadow-pop-sm"
                    : "border-2 border-line bg-surface"
                  : "border-2 border-dashed border-line/30"
              }`}
            >
              <span className="w-6 shrink-0 text-center font-mono text-xs font-bold tabular-nums text-muted">
                {idx + 1}
              </span>
              {player ? (
                <>
                  <Avatar
                    src={player.photoUrl ?? undefined}
                    alt={player.name}
                    size="sm"
                  />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-bold text-ink">
                      {player.name}
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-muted">
                      {isCaptain ? "Capitão" : `Score ${player.score}`}
                    </span>
                  </div>
                  {isCaptain ? (
                    <span className="ml-auto grid h-7 w-7 rotate-6 place-items-center rounded-full border-2 border-line bg-pop-yellow text-pure-black">
                      <Crown className="h-3.5 w-3.5" />
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="text-xs font-medium text-muted">
                  Aguardando…
                </span>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

type CaptainsRevealProps = {
  phase: Extract<Phase, "captains" | "first-picker">;
  players: Player[];
  captainOne: Player | null;
  captainTwo: Player | null;
  firstPicker: 1 | 2;
};

function CaptainsReveal({
  phase,
  players,
  captainOne,
  captainTwo,
  firstPicker,
}: CaptainsRevealProps) {
  return (
    <motion.div
      key="captains-reveal"
      className="flex flex-1 items-center justify-center px-6 py-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35 }}
    >
      <div className="flex w-full max-w-3xl flex-col items-center gap-8">
        <h2 className="text-center font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {phase === "captains" ? (
            "Sorteando capitães…"
          ) : (
            <>
              Quem começa o{" "}
              <span className="inline-block -rotate-2 rounded-xl border-pop border-line bg-pop-yellow px-2 text-pure-black shadow-pop">
                draft?
              </span>
            </>
          )}
        </h2>

        <div className="grid w-full grid-cols-2 gap-4 sm:gap-6">
          <CaptainSlot
            slot={1}
            player={captainOne}
            phase={phase}
            poolSample={players.map((p) => p.name)}
            isFirstPicker={phase === "first-picker" && firstPicker === 1}
            accent="primary"
          />
          <CaptainSlot
            slot={2}
            player={captainTwo}
            phase={phase}
            poolSample={players.map((p) => p.name)}
            isFirstPicker={phase === "first-picker" && firstPicker === 2}
            accent="accent"
          />
        </div>

        <p className="text-center text-sm text-muted">
          {phase === "captains"
            ? "Escolhendo aleatoriamente entre os 10 jogadores selecionados."
            : "O capitão sorteado escolhe primeiro. Depois alternam até completar 5x5."}
        </p>
      </div>
    </motion.div>
  );
}

type CaptainSlotProps = {
  slot: 1 | 2;
  player: Player | null;
  phase: Extract<Phase, "captains" | "first-picker">;
  poolSample: string[];
  isFirstPicker: boolean;
  accent: "primary" | "accent";
};

function CaptainSlot({
  slot,
  player,
  phase,
  poolSample,
  isFirstPicker,
  accent,
}: CaptainSlotProps) {
  const accentBg = accent === "primary" ? "bg-tint-pink" : "bg-tint-lilac";
  const accentFill = accent === "primary" ? "bg-primary" : "bg-accent";

  return (
    <motion.div
      className={`relative flex aspect-[3/4] flex-col items-center justify-center overflow-hidden rounded-pop border-pop border-line ${accentBg} p-4 ${
        isFirstPicker ? "shadow-pop-lg" : "shadow-pop"
      }`}
      animate={{
        scale: isFirstPicker ? 1.04 : 1,
        rotate: isFirstPicker ? (slot === 1 ? -1.5 : 1.5) : 0,
      }}
      transition={{ type: "spring", damping: 16, stiffness: 240 }}
    >
      <div
        className={`absolute left-3 top-3 flex -rotate-2 items-center gap-1 rounded-lg border-2 border-line px-2.5 py-1 text-xs font-bold text-pure-white shadow-pop-sm ${accentFill}`}
      >
        <Shield className="h-3 w-3" /> Time {slot}
      </div>

      {phase === "captains" || !player ? (
        <CaptainScrollerSpin names={poolSample} />
      ) : (
        <CaptainCard player={player} accent={accent} />
      )}

      {isFirstPicker ? (
        <motion.div
          className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-line bg-pop-yellow px-3 py-1 text-xs font-bold text-pure-black shadow-pop-sm"
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", damping: 18, stiffness: 260 }}
        >
          <Sparkles className="h-3 w-3" /> Começa o draft
        </motion.div>
      ) : null}
    </motion.div>
  );
}

function CaptainScrollerSpin({ names }: { names: string[] }) {
  const repeated = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < 6; i++) out.push(...names);
    return out;
  }, [names]);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
      <div className="relative h-44 w-full overflow-hidden rounded-xl border-pop border-line bg-surface">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-11 -translate-y-1/2 border-y-2 border-line bg-pop-yellow/40" />
        <div
          className="absolute inset-0"
          style={{
            maskImage:
              "linear-gradient(to bottom, transparent, black 25%, black 75%, transparent)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent, black 25%, black 75%, transparent)",
          }}
        >
          <motion.ul
            className="flex flex-col items-center gap-0"
            initial={{ y: 0 }}
            animate={{ y: -560 }}
            transition={{
              duration: 1.6,
              ease: [0.12, 0.85, 0.22, 1],
            }}
          >
            {repeated.map((n, i) => (
              <li
                key={`${n}-${i}`}
                className="flex h-11 w-full items-center justify-center font-display text-base font-extrabold tracking-tight text-ink"
              >
                {n}
              </li>
            ))}
          </motion.ul>
        </div>
      </div>
      <span className="pop-eyebrow mt-3 text-muted">Sorteando…</span>
    </div>
  );
}

function CaptainCard({
  player,
  accent,
}: {
  player: Player;
  accent: "primary" | "accent";
}) {
  const accentFill = accent === "primary" ? "bg-primary" : "bg-accent";
  return (
    <motion.div
      className="flex w-full flex-col items-center gap-3 px-4 text-center"
      initial={{ scale: 0.6, opacity: 0, y: 24 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      transition={{ type: "spring", damping: 14, stiffness: 240 }}
    >
      <div className="relative">
        <div className={`rounded-full border-pop border-line p-1 shadow-pop ${accentFill}`}>
          <Avatar
            src={player.photoUrl ?? undefined}
            alt={player.name}
            size="lg"
          />
        </div>
        <span className="pop-sticker absolute -right-2 -top-2 h-9 w-9 rotate-12 bg-pop-yellow text-pure-black shadow-pop-sm">
          <Crown className="h-4 w-4" />
        </span>
      </div>
      <div className="flex flex-col items-center gap-1">
        <span className="font-display text-2xl font-extrabold tracking-tight text-ink">
          {player.name}
        </span>
        <span className="pop-eyebrow text-muted">Capitão</span>
      </div>
    </motion.div>
  );
}
