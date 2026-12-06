"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Ban,
  Coins,
  Crown,
  Loader2,
  Sparkles,
  TrendingUp,
  Type,
} from "lucide-react";
import {
  buyBanAction,
  buyCaptainAction,
  buyTitleAction,
  convertPdlAction,
  placeBetAction,
  type CoinActionResult,
} from "@/app/actions/coin-actions";
import { Button } from "@/components/ui/button";
import { poolMultiplier } from "@/lib/coins/pool";
import {
  BET_MAX,
  BET_MIN,
  COIN_REASON_LABELS,
  PDL_CONVERSION_AMOUNT,
  PRICE_BAN,
  PRICE_CAPTAIN,
  PRICE_PDL_CONVERSION,
  PRICE_TITLE,
  TITLE_MAX_LENGTH,
} from "@/lib/coins/rules";
import type { WalletView } from "@/lib/queries/wallet";
import type { ReactNode } from "react";
import { PurchaseDialog, type PurchaseRequest } from "./purchase-dialog";

export type BanChampionOption = { key: string; name: string; icon: string | null };

type WalletClientProps = {
  token: string;
  wallet: WalletView;
  banOptions: BanChampionOption[];
};

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function Card({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Coins;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-white/70">
        <Icon className="h-4 w-4 text-accent" />
        {title}
      </div>
      {children}
    </div>
  );
}

export function WalletClient({ token, wallet, banOptions }: WalletClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [betAmount, setBetAmount] = useState(50);
  const [title, setTitle] = useState(wallet.customTitle ?? "");
  const [banQuery, setBanQuery] = useState("");
  const [purchase, setPurchase] = useState<PurchaseRequest | null>(null);
  const closePurchase = useCallback(() => setPurchase(null), []);
  const refresh = useCallback(() => router.refresh(), [router]);

  const run = (action: () => Promise<CoinActionResult>, okMessage: string) => {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setSuccess(okMessage);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  const active = wallet.activeMatch;
  const myTeam = active?.team ?? 1;
  const multiplier = active ? poolMultiplier(active.totals, myTeam) : null;
  const myTeamBan = active?.bans.find((b) => b.team === myTeam) ?? null;
  const enemyBan = active?.bans.find((b) => b.team !== myTeam) ?? null;

  const filteredBans = useMemo(() => {
    const q = banQuery.trim().toLowerCase();
    if (!q) return banOptions.slice(0, 24);
    return banOptions.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 24);
  }, [banOptions, banQuery]);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-4 rounded-3xl border border-accent/30 bg-gradient-to-br from-accent/15 via-black/40 to-black/60 p-6">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-white/20 bg-white/10">
          {wallet.photoUrl ? (
            <Image src={wallet.photoUrl} alt={wallet.name} fill className="object-cover" />
          ) : null}
        </div>
        <div className="flex flex-1 flex-col">
          <span className="text-xs uppercase tracking-[0.3em] text-white/50">
            Carteira privada
          </span>
          <h1 className="font-display text-2xl font-bold text-white">{wallet.name}</h1>
          {wallet.customTitle ? (
            <span className="text-xs text-accent">{wallet.customTitle}</span>
          ) : null}
        </div>
        <div className="flex flex-col items-end">
          <span className="flex items-center gap-1.5 text-3xl font-bold text-[#FFD700]">
            <Coins className="h-6 w-6" />
            {wallet.coins}
          </span>
          <span className="text-xs text-white/50">{wallet.score} PDLs</span>
        </div>
      </header>

      <p className="text-center text-xs text-white/40">
        Não compartilhe este link: quem tiver ele aposta e compra no seu nome. No Windows,{" "}
        <a href="/desktop" className="text-accent hover:underline">
          baixe o Person Desktop
        </a>{" "}
        e cole este link nele.
      </p>

      {error ? (
        <div className="rounded-xl border border-red-400/45 bg-red-400/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">
          {success}
        </div>
      ) : null}

      <Card icon={TrendingUp} title="Aposta da partida">
        {!active ? (
          <p className="text-sm text-white/50">
            Você não está em nenhuma partida aberta agora.
          </p>
        ) : (
          <>
            <p className="text-sm text-white/60">
              Partida #{active.matchId} · você está no{" "}
              <span className="font-semibold text-white">
                Time {active.team} ({active.team === 1 ? "Azul" : "Vermelho"})
              </span>
            </p>
            <div className="grid grid-cols-2 gap-3 text-center text-sm">
              {([1, 2] as const).map((t) => (
                <div
                  key={t}
                  className={`rounded-xl border px-3 py-2 ${
                    t === myTeam ? "border-accent/50 bg-accent/10" : "border-white/10"
                  }`}
                >
                  <div className="text-white/50">Bolo do Time {t}</div>
                  <div className="text-lg font-bold text-white">{active.totals[t]}</div>
                </div>
              ))}
            </div>
            {active.myBet ? (
              <p className="text-sm text-emerald-200">
                Você apostou {active.myBet.amount} moedas no seu time.
                {multiplier ? ` Se ganhar, leva ~${multiplier.toFixed(2)}x.` : ""}
              </p>
            ) : active.preMatchOpen ? (
              <div className="flex flex-col gap-2">
                <input
                  type="range"
                  min={BET_MIN}
                  max={Math.max(BET_MIN, Math.min(BET_MAX, wallet.coins))}
                  step={10}
                  value={Math.min(betAmount, Math.max(BET_MIN, wallet.coins))}
                  onChange={(e) => setBetAmount(Number(e.target.value))}
                  className="accent-[#E6C357]"
                  disabled={wallet.coins < BET_MIN}
                />
                <Button
                  type="button"
                  disabled={isPending || wallet.coins < BET_MIN}
                  onClick={() =>
                    run(
                      () => placeBetAction({ token, amount: Math.min(betAmount, wallet.coins) }),
                      "Aposta feita! Boa sorte.",
                    )
                  }
                >
                  {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Apostar {Math.min(betAmount, wallet.coins)} no meu time
                </Button>
                <p className="text-xs text-white/40">
                  Bolo: quem perde deixa as moedas, quem ganha divide proporcional ao que
                  apostou. Se só um lado apostar, todo mundo recebe de volta.
                </p>
              </div>
            ) : (
              <p className="text-sm text-white/50">
                Apostas fecharam quando a pré-partida foi confirmada.
              </p>
            )}
          </>
        )}
      </Card>

      <Card icon={Ban} title={`Banir campeão do adversário · ${PRICE_BAN} moedas`}>
        {!active ? (
          <p className="text-sm text-white/50">Só dá pra banir com uma partida aberta.</p>
        ) : active.championsRandom ? (
          <p className="text-sm text-white/50">
            Partida com campeões aleatórios: ban não vale.
          </p>
        ) : (
          <>
            {myTeamBan ? (
              <p className="text-sm text-emerald-200">
                Seu time baniu <strong>{myTeamBan.championName}</strong>.
              </p>
            ) : null}
            {enemyBan ? (
              <p className="text-sm text-red-200">
                O adversário baniu <strong>{enemyBan.championName}</strong> pro seu time.
              </p>
            ) : null}
            {!myTeamBan && active.preMatchOpen ? (
              <>
                <input
                  value={banQuery}
                  onChange={(e) => setBanQuery(e.target.value)}
                  placeholder="Buscar campeão…"
                  className="rounded-xl border border-white/15 bg-black/40 px-4 py-2 text-white placeholder:text-white/25"
                />
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {filteredBans.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      disabled={isPending || wallet.coins < PRICE_BAN}
                      onClick={() =>
                        setPurchase({
                          tone: "ban",
                          heading: `Banir ${c.name}?`,
                          description: (
                            <>
                              O Time {myTeam === 1 ? 2 : 1} não vai poder jogar de{" "}
                              <strong className="text-white">{c.name}</strong> na partida #
                              {active.matchId}. O ban vai pro Discord com seu nome.
                            </>
                          ),
                          image: c.icon,
                          cost: PRICE_BAN,
                          confirmLabel: "Banir",
                          successLabel: "Banido!",
                          action: () => buyBanAction({ token, championKey: c.key }),
                        })
                      }
                      className="flex flex-col items-center gap-1 rounded-lg border border-white/10 p-1.5 text-[10px] text-white/70 transition hover:border-red-400/60 disabled:opacity-40"
                    >
                      {c.icon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.icon} alt={c.name} className="h-10 w-10 rounded" />
                      ) : null}
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </>
        )}
      </Card>

      <Card icon={Crown} title={`Ser capitão no próximo draft · ${PRICE_CAPTAIN} moedas`}>
        {wallet.hasCaptainTicket ? (
          <p className="text-sm text-emerald-200">
            Ticket ativo: você tem prioridade pra ser capitão no próximo draft em que estiver.
          </p>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={isPending || wallet.coins < PRICE_CAPTAIN}
            onClick={() =>
              run(() => buyCaptainAction({ token }), "Ticket de capitão comprado!")
            }
          >
            Comprar ticket de capitão
          </Button>
        )}
      </Card>

      <Card icon={Type} title={`Título no perfil · ${PRICE_TITLE} moedas`}>
        <div className="flex gap-2">
          <input
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Rei do Baron"
            className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2 text-white placeholder:text-white/25"
          />
          <Button
            type="button"
            variant="outline"
            disabled={isPending || wallet.coins < PRICE_TITLE || !title.trim()}
            onClick={() =>
              run(() => buyTitleAction({ token, title }), "Título atualizado!")
            }
          >
            Comprar
          </Button>
        </div>
      </Card>

      <Card
        icon={Sparkles}
        title={`Converter em PDL · ${PRICE_PDL_CONVERSION} moedas = +${PDL_CONVERSION_AMOUNT} PDL`}
      >
        {wallet.pdlConversionAvailableAt ? (
          <p className="text-sm text-white/50">
            Disponível de novo em {dateTime.format(wallet.pdlConversionAvailableAt)}.
          </p>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={isPending || wallet.coins < PRICE_PDL_CONVERSION}
            onClick={() =>
              setPurchase({
                tone: "gold",
                heading: `Trocar por +${PDL_CONVERSION_AMOUNT} PDL?`,
                description: (
                  <>
                    Vai de <strong className="text-white">{wallet.score}</strong> pra{" "}
                    <strong className="text-white">{wallet.score + PDL_CONVERSION_AMOUNT}</strong>{" "}
                    PDLs. Só dá pra converter de novo daqui a 7 dias.
                  </>
                ),
                cost: PRICE_PDL_CONVERSION,
                confirmLabel: "Converter",
                successLabel: `+${PDL_CONVERSION_AMOUNT} PDL`,
                action: () => convertPdlAction({ token }),
              })
            }
          >
            Converter (1x por semana)
          </Button>
        )}
      </Card>

      <Card icon={Coins} title="Extrato">
        {wallet.transactions.length === 0 ? (
          <p className="text-sm text-white/50">
            Nada ainda. Cada partida rende moedas: +10 por jogar, +10 por vencer, +15 de
            MVP e +20 na primeira do dia (até 6 partidas por dia).
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-white/5 text-sm">
            {wallet.transactions.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2">
                <span className="text-white/70">
                  {COIN_REASON_LABELS[t.reason] ?? t.reason}
                  {t.matchId ? (
                    <span className="text-white/35"> · #{t.matchId}</span>
                  ) : null}
                  <span className="block text-xs text-white/35">
                    {dateTime.format(t.createdAt)}
                  </span>
                </span>
                <span
                  className={`font-semibold ${t.amount >= 0 ? "text-emerald-300" : "text-red-300"}`}
                >
                  {t.amount >= 0 ? "+" : ""}
                  {t.amount}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <PurchaseDialog
        request={purchase}
        balance={wallet.coins}
        onClose={closePurchase}
        onSuccess={refresh}
      />
    </div>
  );
}
