"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { completeMatchAction } from "@/app/actions/player-actions";
import { createVotingSessionAction } from "@/app/actions/voting-actions";
import { unwrapAction } from "@/lib/actions/result";
import { Button } from "@/components/ui/button";
import type { MatchWithTeams } from "@/lib/queries/players";
import {
  applyManualLink,
  autoLinkRoflPlayers,
  buildRoflImportResult,
  kdaScore,
} from "@/lib/rofl/match-players";
import { parseRoflFile } from "@/lib/rofl/parse-rofl";
import type {
  ParsedRofl,
  RoflImportResult,
  RoflPlayerLink,
} from "@/lib/rofl/types";
import { FileUp, MonitorDown, Users, Vote } from "lucide-react";

type Step =
  | "mode"
  | "rofl-upload"
  | "rofl-pair"
  | "rofl-preview"
  | "winner"
  | "mvp"
  | "dud"
  | "summary";
type CompletionMode = "normal" | "voting" | "rofl" | null;

export type DesktopGameReport = {
  reporterName: string;
  lcuGameId: string;
  createdAt: string;
  payload: ParsedRofl;
};

interface CompleteMatchDialogProps {
  match: MatchWithTeams;
  /** Relatórios do Person Desktop, do mais recente pro mais antigo. */
  gameReports?: DesktopGameReport[];
}

function reportFingerprint(report: DesktopGameReport) {
  return [...report.payload.players]
    .map(
      (p) =>
        `${p.RIOT_ID_GAME_NAME.toLowerCase()}:${p.WIN}:${p.CHAMPIONS_KILLED}/${p.NUM_DEATHS}/${p.ASSISTS}`,
    )
    .sort()
    .join("|");
}

function gameReportsDiverge(reports: DesktopGameReport[]) {
  if (reports.length < 2) return false;
  const first = reportFingerprint(reports[0]!);
  return reports.some(
    (r) => r.lcuGameId !== reports[0]!.lcuGameId || reportFingerprint(r) !== first,
  );
}

function PlayerAvatar({
  name,
  photoUrl,
  tone = "primary",
}: {
  name: string;
  photoUrl: string | null;
  tone?: "primary" | "danger";
}) {
  const initials = name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const toneClass =
    tone === "danger"
      ? "bg-tint-red text-ink"
      : "bg-tint-pink text-ink";

  return (
    <div
      className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-line font-display text-sm font-extrabold ${toneClass}`}
    >
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt={name}
          className="h-full w-full object-cover"
        />
      ) : (
        initials
      )}
    </div>
  );
}

export function CompleteMatchDialog({ match, gameReports = [] }: CompleteMatchDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("mode");
  const [mode, setMode] = useState<CompletionMode>(null);
  const [winnerTeam, setWinnerTeam] = useState<1 | 2 | null>(null);
  const [mvpPlayerId, setMvpPlayerId] = useState<number | null>(null);
  const [dudPlayerId, setDudPlayerId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isParsingRofl, setIsParsingRofl] = useState(false);

  const [parsedRofl, setParsedRofl] = useState<ParsedRofl | null>(null);
  const [roflLinks, setRoflLinks] = useState<RoflPlayerLink[]>([]);
  const [roflImport, setRoflImport] = useState<RoflImportResult | null>(null);
  const [roflSource, setRoflSource] = useState<"file" | "app">("file");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  const reportsDiverge = useMemo(() => gameReportsDiverge(gameReports), [gameReports]);

  const roster = useMemo(
    () =>
      [...match.teams[1], ...match.teams[2]].map((p) => ({
        playerId: p.playerId,
        name: p.name,
        team: p.team,
        riotGameName: p.riotGameName,
        photoUrl: p.photoUrl,
      })),
    [match.teams],
  );

  const rosterById = useMemo(
    () => new Map(roster.map((p) => [p.playerId, p])),
    [roster],
  );

  const winnerPlayers = useMemo(
    () => (winnerTeam ? match.teams[winnerTeam] : []),
    [match.teams, winnerTeam],
  );
  const loserTeam = winnerTeam ? (winnerTeam === 1 ? 2 : 1) : null;
  const loserPlayers = useMemo(
    () => (loserTeam ? match.teams[loserTeam] : []),
    [match.teams, loserTeam],
  );

  const unmatchedLinks = useMemo(
    () => roflLinks.filter((link) => link.playerId == null),
    [roflLinks],
  );

  const usedPlayerIds = useMemo(
    () =>
      new Set(
        roflLinks
          .map((link) => link.playerId)
          .filter((id): id is number => id != null),
      ),
    [roflLinks],
  );

  const availableRoster = useMemo(
    () => roster.filter((p) => !usedPlayerIds.has(p.playerId)),
    [roster, usedPlayerIds],
  );

  const resetState = () => {
    setStep("mode");
    setMode(null);
    setWinnerTeam(null);
    setMvpPlayerId(null);
    setDudPlayerId(null);
    setErrorMessage(null);
    setParsedRofl(null);
    setRoflLinks([]);
    setRoflImport(null);
    setRoflSource("file");
    setIsParsingRofl(false);
  };

  const closeDialog = () => {
    if (isPending || isParsingRofl) return;
    setOpen(false);
    resetState();
  };

  const openDialog = () => {
    resetState();
    setOpen(true);
  };

  const handleModeSelect = (selectedMode: "normal" | "voting" | "rofl") => {
    setMode(selectedMode);
    setErrorMessage(null);
    if (selectedMode === "rofl") {
      setStep("rofl-upload");
      return;
    }
    setStep("winner");
  };

  const loadParsedRofl = (parsed: ParsedRofl) => {
    const links = autoLinkRoflPlayers(parsed.players, roster);
    setParsedRofl(parsed);
    setRoflLinks(links);
    if (links.some((link) => link.playerId == null)) {
      setStep("rofl-pair");
    } else {
      const result = buildRoflImportResult(parsed, links, roster);
      applyRoflResult(result);
      setStep("rofl-preview");
    }
  };

  const handleAppReports = () => {
    const latest = gameReports[0];
    if (!latest) return;
    setMode("rofl");
    setRoflSource("app");
    setErrorMessage(null);
    try {
      loadParsedRofl(latest.payload);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Não foi possível usar os dados do app.",
      );
      setStep("rofl-pair");
    }
  };

  const handleRoflFile = async (file: File | null) => {
    if (!file) return;
    setIsParsingRofl(true);
    setErrorMessage(null);
    setRoflSource("file");
    try {
      loadParsedRofl(await parseRoflFile(file));
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível ler o arquivo .rofl.",
      );
    } finally {
      setIsParsingRofl(false);
    }
  };

  const applyRoflResult = (result: RoflImportResult) => {
    setRoflImport(result);
    setWinnerTeam(result.winnerTeam);
    setMvpPlayerId(result.suggestedMvpPlayerId);
    setDudPlayerId(result.suggestedDudPlayerId);
  };

  const handleFinishPairing = () => {
    if (!parsedRofl) return;
    try {
      setErrorMessage(null);
      const result = buildRoflImportResult(parsedRofl, roflLinks, roster);
      applyRoflResult(result);
      setStep("rofl-preview");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Pareie todos os jogadores para continuar.",
      );
    }
  };

  const handleWinnerSelect = (team: 1 | 2) => {
    setWinnerTeam(team);
    setMvpPlayerId(null);
    setDudPlayerId(null);

    if (mode === "voting") {
      startTransition(async () => {
        try {
          const result = await unwrapAction(
            createVotingSessionAction({
              matchId: match.id,
              winnerTeam: team,
            }),
          );
          const votingUrl = `${window.location.origin}/voting/${result.sessionId}`;
          setStep("summary");
          setErrorMessage(null);
          (window as unknown as { votingUrl?: string }).votingUrl = votingUrl;
        } catch (error) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Erro ao criar sessão de votação",
          );
        }
      });
    } else {
      setStep("mvp");
    }
    setErrorMessage(null);
  };

  const handleMvpSelect = (playerId: number) => {
    setMvpPlayerId(playerId);
    setStep("dud");
    setErrorMessage(null);
  };

  const handleDudSelect = (playerId: number) => {
    setDudPlayerId(playerId);
    setStep("summary");
    setErrorMessage(null);
  };

  const handleBack = () => {
    if (step === "summary" && (mode === "normal" || mode === "rofl")) {
      setStep("dud");
      return;
    }
    if (step === "dud") {
      setStep("mvp");
      return;
    }
    if (step === "mvp") {
      if (mode === "rofl") {
        setStep("rofl-preview");
        return;
      }
      setMvpPlayerId(null);
      setWinnerTeam(null);
      setStep("winner");
      return;
    }
    const roflStart = roflSource === "app" ? "mode" : "rofl-upload";
    if (step === "rofl-preview") {
      setStep(roflLinks.some((l) => !l.autoMatched) ? "rofl-pair" : roflStart);
      return;
    }
    if (step === "rofl-pair" && roflStart === "rofl-upload") {
      setStep("rofl-upload");
      return;
    }
    if (step === "rofl-upload" || step === "rofl-pair" || step === "winner") {
      setWinnerTeam(null);
      setRoflImport(null);
      setParsedRofl(null);
      setRoflLinks([]);
      setStep("mode");
      return;
    }
    closeDialog();
  };

  const handleConfirm = () => {
    if (!winnerTeam || !mvpPlayerId || !dudPlayerId) {
      setErrorMessage("Selecione todas as opções antes de confirmar.");
      return;
    }

    startTransition(async () => {
      try {
        setErrorMessage(null);
        await unwrapAction(
          completeMatchAction({
            matchId: match.id,
            winnerTeam,
            mvpPlayerId,
            dudPlayerId,
            ...(roflImport
              ? {
                  roflImported: true,
                  gameLengthMs: roflImport.gameLengthMs,
                  playerStats: roflImport.playerStats.map((stat) => ({
                    playerId: stat.playerId,
                    kills: stat.kills,
                    deaths: stat.deaths,
                    assists: stat.assists,
                    championKey: stat.championKey,
                    championName: stat.championName,
                  })),
                }
              : {}),
          }),
        );
        closeDialog();
        router.refresh();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Não foi possível encerrar a partida.",
        );
      }
    });
  };

  const stepTitle: Record<Step, string> = {
    mode: "Escolha o modo de finalização",
    "rofl-upload": "Importe o replay (.rofl)",
    "rofl-pair": "Pareie os jogadores não encontrados",
    "rofl-preview":
      roflSource === "app" ? "Confira o que o app preencheu" : "Confira o que o replay preencheu",
    winner: "Selecione o time vencedor",
    mvp: "Escolha o MVP do time vencedor",
    dud: "Escolha o pior do time perdedor",
    summary:
      mode === "voting" ? "Link de votação gerado!" : "Confirme o resultado",
  };

  const copyVotingLink = () => {
    const url = (window as unknown as { votingUrl?: string }).votingUrl;
    if (url) {
      navigator.clipboard.writeText(url);
      alert("Link copiado para a área de transferência!");
    }
  };

  const kdaForPlayer = (playerId: number) => {
    const stat = roflImport?.playerStats.find((s) => s.playerId === playerId);
    if (!stat) return null;
    return `${stat.kills}/${stat.deaths}/${stat.assists}`;
  };

  const StepBadge = ({ label, active }: { label: string; active: boolean }) => (
    <span
      className={`rounded-full border-2 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${
        active
          ? "border-line bg-primary text-pure-white shadow-pop-sm"
          : "border-line/25 bg-surface-2 text-muted"
      }`}
    >
      {label}
    </span>
  );

  return (
    <>
      <Button
        variant="primary"
        className="w-fit bg-pop-red text-pure-white"
        onClick={openDialog}
        disabled={isPending}
      >
        Encerrar partida
      </Button>

      {mounted
        ? createPortal(
            <AnimatePresence>
              {open && (
                <motion.div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-pure-black/50 p-4 backdrop-blur-sm"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <motion.div
                    className="pop-card relative max-h-[92vh] w-full max-w-3xl overflow-y-auto p-6 shadow-pop-lg"
                    initial={{ scale: 0.92, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.9, opacity: 0 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                  >
                    <button
                      type="button"
                      onClick={closeDialog}
                      className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border-2 border-line bg-surface text-ink shadow-pop-sm transition hover:bg-tint-yellow"
                      aria-label="Fechar"
                    >
                      ✕
                    </button>
                    <div className="flex items-center justify-between gap-4 pr-10">
                      <div className="flex flex-col gap-1">
                        <span className="pop-eyebrow">
                          Encerrar partida #{match.id}
                        </span>
                        <h3 className="font-display text-2xl font-extrabold tracking-tight text-ink">
                          {stepTitle[step]}
                        </h3>
                      </div>
                      <div className="hidden flex-wrap justify-end gap-2 sm:flex">
                        <StepBadge
                          label="Vencedor"
                          active={Boolean(winnerTeam) || step === "mvp" || step === "dud" || step === "summary"}
                        />
                        <StepBadge
                          label="MVP"
                          active={step === "dud" || step === "summary"}
                        />
                        <StepBadge label="Pior" active={step === "summary"} />
                      </div>
                    </div>

                    <div className="mt-6 space-y-4">
                      {step === "mode" && (
                        <div
                          className={`grid gap-4 ${gameReports.length > 0 ? "sm:grid-cols-2" : "md:grid-cols-3"}`}
                        >
                          {gameReports.length > 0 ? (
                            <motion.button
                              type="button"
                              onClick={handleAppReports}
                              className="group flex flex-col gap-4 rounded-pop border-pop border-line p-5 text-left shadow-pop pop-press bg-tint-mint sm:col-span-2"
                              whileHover={{ scale: 1.02, y: -4 }}
                              whileTap={{ scale: 0.98 }}
                            >
                              <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line bg-pop-green text-pure-black">
                                <MonitorDown className="h-6 w-6" />
                              </div>
                              <div className="flex flex-col gap-2">
                                <h4 className="font-display text-lg font-extrabold tracking-tight text-ink">
                                  Dados do app ({gameReports.length}{" "}
                                  {gameReports.length === 1 ? "jogador enviou" : "jogadores enviaram"})
                                </h4>
                                <p className="text-sm leading-relaxed text-ink/75">
                                  O Person Desktop já mandou vencedor, campeões e KDA da tela de fim
                                  de jogo. Último envio: {gameReports[0]!.reporterName}.
                                </p>
                              </div>
                            </motion.button>
                          ) : null}
                          <motion.button
                            type="button"
                            onClick={() => handleModeSelect("normal")}
                            className="group flex flex-col gap-4 rounded-pop border-pop border-line p-5 text-left shadow-pop pop-press bg-tint-pink"
                            whileHover={{ scale: 1.02, y: -4 }}
                            whileTap={{ scale: 0.98 }}
                          >
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line bg-primary text-pure-white">
                              <Users className="h-6 w-6" />
                            </div>
                            <div className="flex flex-col gap-2">
                              <h4 className="font-display text-lg font-extrabold tracking-tight text-ink">
                                Modo Normal
                              </h4>
                              <p className="text-sm leading-relaxed text-ink/75">
                                Você escolhe vencedor, MVP e pior na hora.
                              </p>
                            </div>
                          </motion.button>

                          <motion.button
                            type="button"
                            onClick={() => handleModeSelect("rofl")}
                            className="group flex flex-col gap-4 rounded-pop border-pop border-line p-5 text-left shadow-pop pop-press bg-tint-yellow"
                            whileHover={{ scale: 1.02, y: -4 }}
                            whileTap={{ scale: 0.98 }}
                          >
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line bg-pop-yellow text-pure-black">
                              <FileUp className="h-6 w-6" />
                            </div>
                            <div className="flex flex-col gap-2">
                              <h4 className="font-display text-lg font-extrabold tracking-tight text-ink">
                                Importar replay
                              </h4>
                              <p className="text-sm leading-relaxed text-ink/75">
                                Lê o `.rofl`, preenche campeões/KDA/vencedor e sugere
                                MVP/dud.
                              </p>
                            </div>
                          </motion.button>

                          <motion.button
                            type="button"
                            onClick={() => handleModeSelect("voting")}
                            className="group flex flex-col gap-4 rounded-pop border-pop border-line p-5 text-left shadow-pop pop-press bg-tint-lilac"
                            whileHover={{ scale: 1.02, y: -4 }}
                            whileTap={{ scale: 0.98 }}
                          >
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line bg-accent text-pure-white">
                              <Vote className="h-6 w-6" />
                            </div>
                            <div className="flex flex-col gap-2">
                              <h4 className="font-display text-lg font-extrabold tracking-tight text-ink">
                                Modo Votação
                              </h4>
                              <p className="text-sm leading-relaxed text-ink/75">
                                Link anônimo para todos votarem MVP e pior.
                              </p>
                            </div>
                          </motion.button>
                        </div>
                      )}

                      {step === "rofl-upload" && (
                        <div className="space-y-4">
                          <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-pop border-pop border-dashed border-line bg-surface-2 px-6 py-12 text-center transition hover:bg-tint-yellow">
                            <span className="pop-sticker h-14 w-14 -rotate-6 bg-pop-yellow text-pure-black">
                              <FileUp className="h-6 w-6" />
                            </span>
                            <div>
                              <p className="font-bold text-ink">
                                {isParsingRofl
                                  ? "Lendo replay..."
                                  : "Solte o .rofl ou clique para escolher"}
                              </p>
                              <p className="mt-1 text-xs text-muted">
                                O arquivo fica só no seu browser — enviamos apenas o
                                JSON extraído.
                              </p>
                            </div>
                            <input
                              type="file"
                              accept=".rofl,application/octet-stream"
                              className="hidden"
                              disabled={isParsingRofl}
                              onChange={(event) => {
                                const file = event.target.files?.[0] ?? null;
                                void handleRoflFile(file);
                                event.target.value = "";
                              }}
                            />
                          </label>
                          <p className="text-xs text-muted">
                            Casamos automaticamente pelo Riot ID (`Nome`). Quem não
                            bater aparece na próxima tela pra parear na mão.
                          </p>
                        </div>
                      )}

                      {step === "rofl-pair" && (
                        <div className="space-y-4">
                          <p className="text-sm text-ink/75">
                            {unmatchedLinks.length > 0
                              ? `${unmatchedLinks.length} nick(s) do replay não bateram com Riot ID. Pareie com o jogador Person.`
                              : "Revise o pareamento e continue."}
                          </p>
                          <div className="space-y-3">
                            {roflLinks.map((link) => {
                              const person = link.playerId
                                ? rosterById.get(link.playerId)
                                : null;
                              return (
                                <div
                                  key={link.roflIndex}
                                  className={`flex flex-col gap-2 rounded-xl border-2 border-line p-3 sm:flex-row sm:items-center sm:justify-between ${
                                    link.playerId == null ? "bg-tint-peach" : "bg-surface"
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-bold text-ink">
                                      {link.stats.RIOT_ID_GAME_NAME ||
                                        link.stats.NAME ||
                                        "(sem nome)"}
                                      {link.stats.RIOT_ID_TAG_LINE
                                        ? `#${link.stats.RIOT_ID_TAG_LINE}`
                                        : ""}
                                    </p>
                                    <p className="text-xs text-muted">
                                      {link.stats.SKIN || "?"} ·{" "}
                                      {link.stats.CHAMPIONS_KILLED}/
                                      {link.stats.NUM_DEATHS}/{link.stats.ASSISTS} ·
                                      time {link.stats.TEAM}
                                      {link.autoMatched ? " · auto" : ""}
                                    </p>
                                  </div>
                                  <select
                                    className="w-full rounded-xl border-pop border-line bg-surface px-3 py-2 text-sm font-medium text-ink focus:shadow-pop focus:outline-none sm:max-w-[220px]"
                                    value={link.playerId ?? ""}
                                    onChange={(event) => {
                                      const value = event.target.value;
                                      setRoflLinks((prev) =>
                                        applyManualLink(
                                          prev,
                                          link.roflIndex,
                                          value ? Number(value) : null,
                                        ),
                                      );
                                    }}
                                  >
                                    <option value="">Selecionar jogador…</option>
                                    {person ? (
                                      <option value={person.playerId}>
                                        {person.name}
                                        {person.riotGameName
                                          ? ` (${person.riotGameName})`
                                          : ""}
                                      </option>
                                    ) : null}
                                    {availableRoster.map((player) => (
                                      <option
                                        key={player.playerId}
                                        value={player.playerId}
                                      >
                                        {player.name}
                                        {player.riotGameName
                                          ? ` (${player.riotGameName})`
                                          : " — sem Riot ID"}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              );
                            })}
                          </div>
                          <Button
                            onClick={handleFinishPairing}
                            disabled={roflLinks.some((l) => l.playerId == null)}
                          >
                            Continuar com pareamento
                          </Button>
                        </div>
                      )}

                      {step === "rofl-preview" && roflImport && (
                        <div className="space-y-4">
                          {roflSource === "app" && reportsDiverge ? (
                            <div className="rounded-xl border-2 border-line bg-tint-red px-4 py-3 text-sm font-medium text-ink">
                              ⚠️ Os envios do app não batem entre si (partida ou KDA diferentes). Usando o
                              mais recente, do {gameReports[0]!.reporterName}. Confira antes de
                              confirmar.
                            </div>
                          ) : null}
                          <div className="rounded-xl border-2 border-line bg-tint-yellow px-4 py-3 text-sm font-medium text-ink">
                            {roflSource === "app"
                              ? `Enviado pelo app (${gameReports.length} ${gameReports.length === 1 ? "envio" : reportsDiverge ? "envios" : "envios iguais"})`
                              : "Importado do replay"}
                            {roflImport.gameVersion
                              ? ` · patch ${roflImport.gameVersion}`
                              : ""}
                            {roflImport.gameLengthMs
                              ? ` · ${Math.round(roflImport.gameLengthMs / 60000)} min`
                              : ""}
                            . Time {roflImport.winnerTeam} venceu. MVP/dud sugeridos —
                            você confirma nas próximas telas.
                          </div>
                          <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
                            {roflImport.playerStats.map((stat) => {
                              const person = rosterById.get(stat.playerId);
                              return (
                                <div
                                  key={stat.playerId}
                                  className="rounded-xl border-2 border-line bg-surface px-3 py-2 text-sm"
                                >
                                  <p className="font-bold text-ink">
                                    {person?.name ?? `#${stat.playerId}`}
                                  </p>
                                  <p className="text-xs text-muted">
                                    {stat.championName ?? "?"} · {stat.kills}/
                                    {stat.deaths}/{stat.assists} · KDA{" "}
                                    {kdaScore(
                                      stat.kills,
                                      stat.deaths,
                                      stat.assists,
                                    ).toFixed(2)}
                                    {stat.playerId ===
                                    roflImport.suggestedMvpPlayerId
                                      ? " · sug. MVP"
                                      : ""}
                                    {stat.playerId ===
                                    roflImport.suggestedDudPlayerId
                                      ? " · sug. dud"
                                      : ""}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                          <Button
                            onClick={() => {
                              setStep("mvp");
                              setErrorMessage(null);
                            }}
                          >
                            Seguir para confirmar MVP
                          </Button>
                        </div>
                      )}

                      {step === "winner" && (
                        <div className="grid gap-4 md:grid-cols-2">
                          {[1, 2].map((team) => (
                            <motion.button
                              key={team}
                              type="button"
                              onClick={() => handleWinnerSelect(team as 1 | 2)}
                              className={`pop-press flex flex-col gap-3 rounded-pop border-pop border-line p-5 text-left shadow-pop ${
                                team === 1 ? "bg-tint-lilac" : "bg-tint-red"
                              } ${
                                winnerTeam === team
                                  ? "ring-4 ring-pop-yellow ring-offset-2 ring-offset-surface"
                                  : ""
                              }`}
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className={`font-display text-2xl font-extrabold tracking-tight ${
                                    team === 1 ? "text-team-blue" : "text-team-red"
                                  }`}
                                >
                                  Time {team}
                                </span>
                                <span className="text-xs font-bold uppercase tracking-[0.1em] text-ink/60">
                                  {match.teams[team as 1 | 2].length} jogadores
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-sm font-medium text-ink/80">
                                {match.teams[team as 1 | 2].map((player) => (
                                  <span key={player.playerId} className="truncate">
                                    {player.name}
                                  </span>
                                ))}
                              </div>
                            </motion.button>
                          ))}
                        </div>
                      )}

                      {step === "mvp" && winnerTeam && (
                        <div className="flex flex-col gap-3">
                          <p className="text-sm text-ink/75">
                            Selecione quem brilhou no time vencedor.
                            {roflImport ? " Sugestão vem do KDA do replay." : ""}
                          </p>
                          <div className="grid gap-3 md:grid-cols-2">
                            {winnerPlayers.map((player) => (
                              <motion.button
                                key={player.playerId}
                                type="button"
                                onClick={() => handleMvpSelect(player.playerId)}
                                className={`flex items-center gap-3 rounded-xl border-2 border-line p-3 text-left transition-[transform,box-shadow,background-color] duration-100 hover:-translate-y-px hover:shadow-pop-sm ${
                                  mvpPlayerId === player.playerId
                                    ? "bg-tint-yellow shadow-pop"
                                    : "bg-surface"
                                }`}
                                whileHover={{ scale: 1.01 }}
                                whileTap={{ scale: 0.99 }}
                              >
                                <PlayerAvatar
                                  name={player.name}
                                  photoUrl={player.photoUrl}
                                />
                                <div className="flex flex-col">
                                  <span className="font-bold text-ink">
                                    {player.name}
                                    {roflImport?.suggestedMvpPlayerId ===
                                    player.playerId
                                      ? " · sugerido"
                                      : ""}
                                  </span>
                                  <span className="font-mono text-xs tabular-nums text-muted">
                                    {kdaForPlayer(player.playerId)
                                      ? `KDA ${kdaForPlayer(player.playerId)}`
                                      : `PDLs atuais: ${player.score}`}
                                  </span>
                                </div>
                              </motion.button>
                            ))}
                          </div>
                        </div>
                      )}

                      {step === "dud" && loserTeam && (
                        <div className="flex flex-col gap-3">
                          <p className="text-sm text-ink/75">
                            Quem deixou a desejar no time perdedor?
                            {roflImport ? " Sugestão vem do KDA do replay." : ""}
                          </p>
                          <div className="grid gap-3 md:grid-cols-2">
                            {loserPlayers.map((player) => (
                              <motion.button
                                key={player.playerId}
                                type="button"
                                onClick={() => handleDudSelect(player.playerId)}
                                className={`flex items-center gap-3 rounded-xl border-2 border-line p-3 text-left transition-[transform,box-shadow,background-color] duration-100 hover:-translate-y-px hover:shadow-pop-sm ${
                                  dudPlayerId === player.playerId
                                    ? "bg-tint-red shadow-pop"
                                    : "bg-surface"
                                }`}
                                whileHover={{ scale: 1.01 }}
                                whileTap={{ scale: 0.99 }}
                              >
                                <PlayerAvatar
                                  name={player.name}
                                  photoUrl={player.photoUrl}
                                  tone="danger"
                                />
                                <div className="flex flex-col">
                                  <span className="font-bold text-ink">
                                    {player.name}
                                    {roflImport?.suggestedDudPlayerId ===
                                    player.playerId
                                      ? " · sugerido"
                                      : ""}
                                  </span>
                                  <span className="font-mono text-xs tabular-nums text-muted">
                                    {kdaForPlayer(player.playerId)
                                      ? `KDA ${kdaForPlayer(player.playerId)}`
                                      : `PDLs atuais: ${player.score}`}
                                  </span>
                                </div>
                              </motion.button>
                            ))}
                          </div>
                        </div>
                      )}

                      {step === "summary" && mode === "voting" && winnerTeam && (
                        <div className="space-y-4 rounded-pop border-pop border-line bg-tint-lilac p-6 shadow-pop-sm">
                          <div className="flex items-center gap-3">
                            <div className="pop-sticker h-12 w-12 -rotate-6 bg-accent text-pure-white shadow-pop-sm">
                              <Vote className="h-6 w-6" />
                            </div>
                            <div className="flex flex-col">
                              <h4 className="font-display text-lg font-extrabold tracking-tight text-ink">
                                Votação ativa!
                              </h4>
                              <p className="text-sm text-ink/70">
                                Time {winnerTeam} venceu
                              </p>
                            </div>
                          </div>

                          <div className="space-y-3">
                            <p className="text-sm text-ink/75">
                              Compartilhe este link com os jogadores para votarem no
                              MVP e pior jogador:
                            </p>

                            <div className="flex gap-2">
                              <input
                                type="text"
                                readOnly
                                value={
                                  (window as unknown as { votingUrl?: string })
                                    .votingUrl || "Gerando..."
                                }
                                className="min-w-0 flex-1 rounded-xl border-pop border-line bg-surface px-4 py-2 font-mono text-sm text-ink focus:outline-none"
                              />
                              <Button
                                onClick={copyVotingLink}
                                variant="secondary"
                                className="shrink-0"
                              >
                                Copiar
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}

                      {step === "summary" &&
                        (mode === "normal" || mode === "rofl") &&
                        winnerTeam &&
                        loserTeam &&
                        mvpPlayerId &&
                        dudPlayerId && (
                          <div className="space-y-4 rounded-pop border-pop border-line bg-surface-2 p-4 text-sm text-ink/80">
                            {roflImport ? (
                              <p className="rounded-xl border-2 border-line bg-tint-yellow px-3 py-2 font-medium text-ink">
                                Importado do replay — campeões e KDA serão salvos.
                              </p>
                            ) : null}
                            <p>
                              <strong className="font-display text-base font-extrabold text-ink">Resumo:</strong>
                            </p>
                            <ul className="space-y-2">
                              <li>
                                Time vencedor:{" "}
                                <span className="font-bold text-primary">
                                  Time {winnerTeam}
                                </span>{" "}
                                (cada jogador +25 PDLs)
                              </li>
                              <li>
                                MVP:{" "}
                                <span className="font-bold text-primary">
                                  {
                                    winnerPlayers.find(
                                      (player) => player.playerId === mvpPlayerId,
                                    )?.name
                                  }
                                </span>{" "}
                                (+10 PDLs adicionais)
                              </li>
                              <li>
                                Pior jogador:{" "}
                                <span className="font-bold text-pop-red">
                                  {
                                    loserPlayers.find(
                                      (player) => player.playerId === dudPlayerId,
                                    )?.name
                                  }
                                </span>{" "}
                                (−10 PDLs adicionais)
                              </li>
                            </ul>
                          </div>
                        )}

                      {errorMessage && (
                        <div className="rounded-xl border-2 border-line bg-tint-red px-4 py-3 text-sm font-medium text-ink">
                          {errorMessage}
                        </div>
                      )}
                    </div>

                    <div className="mt-6 flex items-center justify-between">
                      {step !== "summary" || mode === "normal" || mode === "rofl" ? (
                        <Button
                          variant="ghost"
                          onClick={handleBack}
                          disabled={isPending || isParsingRofl}
                        >
                          Voltar
                        </Button>
                      ) : (
                        <span />
                      )}

                      {step === "summary" && mode === "voting" ? (
                        <Button onClick={closeDialog} className="ml-auto">
                          Fechar
                        </Button>
                      ) : step === "summary" &&
                        (mode === "normal" || mode === "rofl") ? (
                        <Button onClick={handleConfirm} disabled={isPending}>
                          {isPending ? "Finalizando..." : "Confirmar resultado"}
                        </Button>
                      ) : null}
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}
