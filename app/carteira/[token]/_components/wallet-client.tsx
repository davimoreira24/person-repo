"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Ban,
  Coins,
  Crown,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Type,
} from "lucide-react";
import {
  buyBanAction,
  buyCaptainAction,
  buyLaneAction,
  buyPdlInsuranceAction,
  buyTitleAction,
  convertPdlAction,
  placeBetAction,
  type CoinActionResult,
} from "@/app/actions/coin-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { poolMultiplier } from "@/lib/coins/pool";
import {
  BET_MAX,
  BET_MIN,
  CAPTAIN_COOLDOWN_DAYS,
  COIN_REASON_LABELS,
  LANE_NAMES,
  PDL_CONVERSION_AMOUNT,
  PRICE_BAN,
  PRICE_CAPTAIN,
  PRICE_LANE,
  PRICE_PDL_CONVERSION,
  PRICE_PDL_INSURANCE,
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

function CoinIcon({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-line bg-pop-yellow font-display text-[10px] font-extrabold leading-none text-pure-black ${className}`}
    >
      $
    </span>
  );
}

function Price({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums text-ink">
      <CoinIcon />
      {value}
    </span>
  );
}

function Note({ tone, children }: { tone: "ok" | "bad" | "info"; children: ReactNode }) {
  const bg =
    tone === "ok" ? "bg-tint-mint" : tone === "bad" ? "bg-tint-red" : "bg-surface-2";
  return (
    <div className={`rounded-xl border-2 border-line px-3 py-2 text-sm font-medium text-ink ${bg}`}>
      {children}
    </div>
  );
}

function ShopItem({
  icon: Icon,
  tint,
  title,
  price,
  priceSuffix,
  className = "",
  children,
}: {
  icon: typeof Coins;
  tint: string;
  title: string;
  price: number;
  priceSuffix?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`pop-card flex flex-col gap-3 p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border-pop border-line text-ink ${tint}`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="flex flex-col items-end gap-0.5">
          <Price value={price} />
          {priceSuffix ? (
            <span className="text-[11px] font-bold text-muted">{priceSuffix}</span>
          ) : null}
        </div>
      </div>
      <h3 className="font-display text-xl font-extrabold tracking-tight text-ink">
        {title}
      </h3>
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

  const banPickerOpen =
    !!active && !active.championsRandom && !myTeamBan && active.preMatchOpen;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.25fr]">
      <div className="flex flex-col gap-5 lg:sticky lg:top-6">
        <header className="pop-card flex items-center gap-4 p-4">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-pop border-line bg-surface-2">
            {wallet.photoUrl ? (
              <Image src={wallet.photoUrl} alt={wallet.name} fill className="object-cover" />
            ) : null}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="pop-eyebrow">Carteira privada</span>
            <h1 className="truncate font-display text-2xl font-extrabold tracking-tight text-ink">
              {wallet.name}
            </h1>
            {wallet.customTitle ? (
              <span className="pop-chip w-fit -rotate-2 bg-tint-yellow">
                {wallet.customTitle}
              </span>
            ) : null}
          </div>
        </header>

        <div className="relative rounded-pop border-pop border-line bg-primary p-6 text-pure-white shadow-pop-lg">
          <span className="pop-sticker absolute -right-3 -top-5 h-16 w-16 rotate-12 bg-pop-yellow text-xs text-pure-black">
            {wallet.score}
            <br />
            PDLs
          </span>
          <span className="text-xs font-bold uppercase tracking-[0.14em] opacity-80">
            Saldo de Person Coins
          </span>
          <div className="mt-1 flex items-end gap-3">
            <span className="font-display text-7xl font-extrabold leading-none tracking-[-0.05em] tabular-nums sm:text-8xl">
              {wallet.coins}
            </span>
            <Coins className="mb-2 h-8 w-8 opacity-90" aria-hidden />
          </div>

          <div className="mt-6">
            <span className="text-xs font-bold uppercase tracking-[0.14em] opacity-80">
              Extrato
            </span>
            {wallet.transactions.length === 0 ? (
              <p className="mt-2 text-sm font-medium text-pure-white/90">
                Nada ainda. Cada partida rende moedas: +10 por jogar, +10 por vencer, +15 de
                MVP e +20 na primeira do dia (até 6 partidas por dia).
              </p>
            ) : (
              <ul className="mt-2 flex max-h-80 flex-col overflow-y-auto pr-1 text-sm">
                {wallet.transactions.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-3 border-t-2 border-pure-white/35 py-2.5"
                  >
                    <span className="min-w-0 font-medium">
                      {COIN_REASON_LABELS[t.reason] ?? t.reason}
                      {t.matchId ? (
                        <span className="opacity-70"> · #{t.matchId}</span>
                      ) : null}
                      <span className="block font-mono text-xs opacity-70">
                        {dateTime.format(t.createdAt)}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-0.5 font-mono font-bold tabular-nums ${
                        t.amount >= 0
                          ? "bg-pure-white text-pure-black"
                          : "bg-pure-black/25 text-pure-white"
                      }`}
                    >
                      {t.amount >= 0 ? "+" : ""}
                      {t.amount}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <p className="rounded-xl border-2 border-dashed border-line/40 px-4 py-3 text-center text-xs font-medium text-muted">
          Não compartilhe este link: quem tiver ele aposta e compra no seu nome. No Windows,{" "}
          <a href="/desktop" className="font-bold text-accent hover:underline">
            baixe o Person Desktop
          </a>{" "}
          e cole este link nele.
        </p>
      </div>

      <div className="flex flex-col gap-6">
        {error ? <Note tone="bad">{error}</Note> : null}
        {success ? <Note tone="ok">{success}</Note> : null}

        <div className="pop-card flex flex-col gap-4 bg-tint-lilac p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-pop border-line bg-accent text-pure-white">
              <TrendingUp className="h-5 w-5" />
            </span>
            <div>
              <span className="pop-eyebrow">Aposta da partida</span>
              <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">
                Confia no seu time?
              </h2>
            </div>
          </div>
          {!active ? (
            <p className="text-sm font-medium text-muted">
              Você não está em nenhuma partida aberta agora.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted">
                Partida <span className="font-mono">#{active.matchId}</span> · você está no{" "}
                <span className="font-bold text-ink">
                  Time {active.team} ({active.team === 1 ? "Azul" : "Vermelho"})
                </span>
              </p>
              <div className="grid grid-cols-2 gap-3 text-center text-sm">
                {([1, 2] as const).map((t) => (
                  <div
                    key={t}
                    className={`relative rounded-xl border-pop border-line bg-surface px-3 py-2.5 ${
                      t === myTeam ? "shadow-pop-sm" : "opacity-80"
                    }`}
                  >
                    {t === myTeam ? (
                      <span className="pop-chip absolute -right-2 -top-3 rotate-3 bg-pop-yellow px-2 py-0.5 text-[10px] text-pure-black">
                        seu time
                      </span>
                    ) : null}
                    <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-muted">
                      <span
                        className={`h-2.5 w-2.5 rounded-full border-2 border-line ${
                          t === 1 ? "bg-team-blue" : "bg-team-red"
                        }`}
                      />
                      Bolo do Time {t}
                    </div>
                    <div className="flex items-center justify-center gap-1.5 font-mono text-xl font-bold tabular-nums text-ink">
                      <CoinIcon />
                      {active.totals[t]}
                    </div>
                  </div>
                ))}
              </div>
              {active.myBet ? (
                <Note tone="ok">
                  Você apostou {active.myBet.amount} moedas no seu time.
                  {multiplier ? ` Se ganhar, leva ~${multiplier.toFixed(2)}x.` : ""}
                </Note>
              ) : active.preMatchOpen ? (
                <div className="flex flex-col gap-3">
                  <input
                    type="range"
                    min={BET_MIN}
                    max={Math.max(BET_MIN, Math.min(BET_MAX, wallet.coins))}
                    step={10}
                    value={Math.min(betAmount, Math.max(BET_MIN, wallet.coins))}
                    onChange={(e) => setBetAmount(Number(e.target.value))}
                    className="accent-primary"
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
                  <p className="text-xs text-muted">
                    Bolo: quem perde deixa as moedas, quem ganha divide proporcional ao que
                    apostou. Se só um lado apostar, todo mundo recebe de volta.
                  </p>
                </div>
              ) : (
                <p className="text-sm font-medium text-muted">
                  Apostas fecharam quando a pré-partida foi confirmada.
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="pop-eyebrow">Loja</span>
            <h2 className="font-display text-4xl font-extrabold tracking-tight text-ink">
              Gasta aí
            </h2>
          </div>
          <span className="pop-chip rotate-2 bg-tint-yellow">
            <CoinIcon className="h-4 w-4 text-[8px]" />
            <span className="font-mono tabular-nums">{wallet.coins}</span> na mão
          </span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <ShopItem
            icon={Ban}
            tint="bg-tint-pink"
            title="Banir campeão do adversário"
            price={PRICE_BAN}
            className={banPickerOpen ? "sm:col-span-2" : ""}
          >
            {!active ? (
              <p className="text-sm text-muted">Só dá pra banir com uma partida aberta.</p>
            ) : active.championsRandom ? (
              <p className="text-sm text-muted">
                Partida com campeões aleatórios: ban não vale.
              </p>
            ) : (
              <>
                {myTeamBan ? (
                  <Note tone="ok">
                    Seu time baniu <strong>{myTeamBan.championName}</strong>.
                  </Note>
                ) : null}
                {enemyBan ? (
                  <Note tone="bad">
                    O adversário baniu <strong>{enemyBan.championName}</strong> pro seu time.
                  </Note>
                ) : null}
                {!myTeamBan && active.preMatchOpen ? (
                  <>
                    <Input
                      value={banQuery}
                      onChange={(e) => setBanQuery(e.target.value)}
                      placeholder="Buscar campeão…"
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
                                  <strong className="text-ink">{c.name}</strong> na partida #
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
                          className="flex min-w-0 flex-col items-center gap-1 rounded-xl border-2 border-line bg-surface p-1.5 text-[10px] font-bold text-ink transition-[transform,background-color,box-shadow] duration-100 hover:-translate-y-0.5 hover:bg-primary hover:text-pure-white hover:shadow-pop-sm disabled:pointer-events-none disabled:opacity-40"
                        >
                          {c.icon ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={c.icon}
                              alt={c.name}
                              className="h-10 w-10 rounded-lg border-2 border-line"
                            />
                          ) : null}
                          <span className="w-full truncate">{c.name}</span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </>
            )}
          </ShopItem>

          <ShopItem
            icon={Crown}
            tint="bg-tint-mint"
            title="Ser capitão no próximo draft"
            price={PRICE_CAPTAIN}
          >
            {wallet.hasCaptainTicket ? (
              <Note tone="ok">
                Ticket ativo: você tem prioridade pra ser capitão no próximo draft em que estiver.
              </Note>
            ) : wallet.captainAvailableAt ? (
              <p className="mt-auto text-sm text-muted">
                1x a cada {CAPTAIN_COOLDOWN_DAYS} dias. Disponível de novo em{" "}
                <span className="font-mono">{dateTime.format(wallet.captainAvailableAt)}</span>.
              </p>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-auto"
                disabled={isPending || wallet.coins < PRICE_CAPTAIN}
                onClick={() =>
                  run(() => buyCaptainAction({ token }), "Ticket de capitão comprado!")
                }
              >
                Comprar ticket de capitão
              </Button>
            )}
          </ShopItem>

          <ShopItem icon={MapPin} tint="bg-tint-yellow" title="Escolher a lane" price={PRICE_LANE}>
            {wallet.laneTicket !== null ? (
              <Note tone="ok">
                Ticket ativo: você joga de{" "}
                <strong>{LANE_NAMES[wallet.laneTicket]}</strong> na próxima partida. Pode trocar a
                rota de graça até lá.
              </Note>
            ) : (
              <p className="text-sm text-muted">
                Vale pra próxima partida em que você estiver. Se alguém do seu time comprou a
                mesma rota antes, ele leva e você guarda o ticket.
              </p>
            )}
            <div className="mt-auto flex flex-wrap gap-1.5">
              {LANE_NAMES.map((name, lane) => {
                const current = wallet.laneTicket === lane;
                const hasTicket = wallet.laneTicket !== null;
                return (
                  <button
                    key={name}
                    type="button"
                    disabled={
                      isPending || current || (!hasTicket && wallet.coins < PRICE_LANE)
                    }
                    onClick={() =>
                      hasTicket
                        ? run(() => buyLaneAction({ token, lane }), `Rota trocada pra ${name}!`)
                        : setPurchase({
                            tone: "gold",
                            heading: `Jogar de ${name}?`,
                            description: (
                              <>
                                Na próxima partida em que você estiver, sua rota vai ser{" "}
                                <strong className="text-ink">{name}</strong>. Dá pra trocar a rota
                                depois sem pagar de novo.
                              </>
                            ),
                            cost: PRICE_LANE,
                            confirmLabel: "Comprar",
                            successLabel: name,
                            action: () => buyLaneAction({ token, lane }),
                          })
                    }
                    className={`rounded-xl border-2 border-line px-2.5 py-1.5 text-xs font-bold transition-[transform,background-color,box-shadow] duration-100 hover:-translate-y-0.5 hover:shadow-pop-sm disabled:pointer-events-none ${
                      current
                        ? "bg-primary text-pure-white"
                        : "bg-surface text-ink hover:bg-tint-yellow disabled:opacity-40"
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </ShopItem>

          <ShopItem
            icon={ShieldCheck}
            tint="bg-tint-mint"
            title="Seguro de PDL"
            price={PRICE_PDL_INSURANCE}
            priceSuffix="−50% na derrota"
          >
            {wallet.hasPdlInsurance ? (
              <Note tone="ok">
                Seguro ativo: na próxima derrota você perde só metade do PDL do time.
              </Note>
            ) : (
              <>
                <p className="text-sm text-muted">
                  Na próxima derrota, perde só metade do PDL do time. Só é gasto quando você
                  perde, e não vale em partida com Desafio PDL ativado.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-auto"
                  disabled={isPending || wallet.coins < PRICE_PDL_INSURANCE}
                  onClick={() =>
                    setPurchase({
                      tone: "gold",
                      heading: "Comprar seguro de PDL?",
                      description: (
                        <>
                          Na sua próxima derrota (sem Desafio PDL), você perde só metade do PDL do
                          time. Fica guardado até precisar.
                        </>
                      ),
                      cost: PRICE_PDL_INSURANCE,
                      confirmLabel: "Comprar",
                      successLabel: "Segurado!",
                      action: () => buyPdlInsuranceAction({ token }),
                    })
                  }
                >
                  Comprar seguro
                </Button>
              </>
            )}
          </ShopItem>

          <ShopItem icon={Type} tint="bg-tint-lilac" title="Título no perfil" price={PRICE_TITLE}>
            <div className="mt-auto flex gap-2">
              <Input
                value={title}
                maxLength={TITLE_MAX_LENGTH}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Rei do Baron"
                className="min-w-0 flex-1"
              />
              <Button
                type="button"
                variant="outline"
                className="h-auto"
                disabled={isPending || wallet.coins < PRICE_TITLE || !title.trim()}
                onClick={() =>
                  run(() => buyTitleAction({ token, title }), "Título atualizado!")
                }
              >
                Comprar
              </Button>
            </div>
          </ShopItem>

          <ShopItem
            icon={Sparkles}
            tint="bg-tint-peach"
            title={`Converter em +${PDL_CONVERSION_AMOUNT} PDL`}
            price={PRICE_PDL_CONVERSION}
            priceSuffix={`= +${PDL_CONVERSION_AMOUNT} PDL`}
          >
            {wallet.pdlConversionAvailableAt ? (
              <p className="mt-auto text-sm text-muted">
                Disponível de novo em{" "}
                <span className="font-mono">
                  {dateTime.format(wallet.pdlConversionAvailableAt)}
                </span>
                .
              </p>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-auto"
                disabled={isPending || wallet.coins < PRICE_PDL_CONVERSION}
                onClick={() =>
                  setPurchase({
                    tone: "gold",
                    heading: `Trocar por +${PDL_CONVERSION_AMOUNT} PDL?`,
                    description: (
                      <>
                        Vai de <strong className="text-ink">{wallet.score}</strong> pra{" "}
                        <strong className="text-ink">
                          {wallet.score + PDL_CONVERSION_AMOUNT}
                        </strong>{" "}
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
          </ShopItem>
        </div>
      </div>

      <PurchaseDialog
        request={purchase}
        balance={wallet.coins}
        onClose={closePurchase}
        onSuccess={refresh}
      />
    </div>
  );
}
