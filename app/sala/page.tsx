import Link from "next/link";
import { getPlayers } from "@/lib/queries/players";
import { decodeLobbyParam, matchLobbyMembers } from "@/lib/queries/lobby";
import { getCaptainTicketQueue } from "@/lib/queries/wallet";
import { ErrorScreen } from "@/components/error-screen";
import { buttonStyles } from "@/components/ui/button-styles";
import { LobbyMatchClient } from "./_components/lobby-match-client";

export const dynamic = "force-dynamic";

export default async function SalaPage({
  searchParams,
}: {
  searchParams: { m?: string };
}) {
  const members = decodeLobbyParam(searchParams.m);
  if (!members) {
    return (
      <ErrorScreen
        sticker="sala"
        title="Não deu pra ler a sala."
        description="Abra uma sala personalizada no LoL e use o botão Criar partida com a sala no app desktop."
      >
        <Link href="/players" className={buttonStyles()}>
          Montar na mão
        </Link>
      </ErrorScreen>
    );
  }

  const [{ slots, overflow }, allPlayers, captainQueue] = await Promise.all([
    matchLobbyMembers(members),
    getPlayers(),
    getCaptainTicketQueue(),
  ]);

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 pb-20 pt-10">
      <header className="flex flex-col gap-2">
        <span className="pop-eyebrow">Sala do LoL</span>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
          Criar partida com a sala
        </h1>
        <p className="max-w-2xl font-medium text-muted">
          {members.length} jogador{members.length === 1 ? "" : "es"} na sala. Confere quem o Person
          reconheceu, completa quem faltou e escolhe como montar os times. As regras de Condições da
          lobby valem aqui também.
        </p>
      </header>
      <LobbyMatchClient
        initialSlots={slots}
        overflow={overflow}
        players={allPlayers}
        captainQueue={captainQueue}
      />
    </section>
  );
}
