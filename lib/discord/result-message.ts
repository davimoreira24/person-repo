import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { matches } from "@/lib/db/schema";
import { generateGeminiText } from "@/lib/ai/gemini";
import { postDiscordWebhook } from "@/lib/discord/webhook";
import { getMatchById, type MatchTeamPlayer } from "@/lib/queries/players";
import { getMatchBans, getMatchBetsSummary } from "@/lib/queries/wallet";
import { getWeeklyClown } from "@/lib/queries/weekly-clown";

const LANE_LABELS = ["Topo", "Selva", "Meio", "Atirador", "Suporte"] as const;

function kda(p: MatchTeamPlayer): string | null {
  if (p.kills == null || p.deaths == null || p.assists == null) return null;
  return `${p.kills}/${p.deaths}/${p.assists}`;
}

function playerLine(p: MatchTeamPlayer, laneIndex: number): string {
  const parts = [`${LANE_LABELS[laneIndex] ?? "Rota"} — ${p.name}`];
  if (p.championName) parts.push(`(${p.championName})`);
  const score = kda(p);
  if (score) parts.push(score);
  const tags = [
    p.isMvp ? "MVP" : null,
    p.isDud ? "PIOR" : null,
    p.challengeActive ? "desafio" : null,
    p.bravura ? "bravura" : null,
  ].filter(Boolean);
  if (tags.length > 0) parts.push(`[${tags.join(", ")}]`);
  return parts.join(" ");
}

function buildRecapPrompt(facts: string): string {
  return [
    "Você é um narrador de futebol brasileiro, exagerado e zoeiro, narrando uma partida personalizada de League of Legends entre amigos (o grupo se chama Person).",
    "Escreva uma crônica curta em português do Brasil, no máximo 600 caracteres, em um único parágrafo.",
    "Exalte o MVP, zoe o pior da partida com humor leve (sem palavrão pesado, sem ofensa pessoal, sem preconceito) e cite pelo menos um detalhe dos números, se houver.",
    "Não invente estatísticas que não estão nos dados. Não use hashtags nem markdown.",
    "",
    "Dados da partida:",
    facts,
  ].join("\n");
}

/**
 * Posta o resultado (e a crônica de IA, se `GEMINI_API_KEY` existir) no Discord e salva a crônica.
 * Nunca lança — encerrar a partida não pode falhar por causa disso.
 */
export async function notifyMatchResultToDiscord(matchId: number): Promise<void> {
  try {
    const match = await getMatchById(matchId);
    if (!match?.winnerTeam) return;

    const [bets, bans, clownBefore, clownNow] = await Promise.all([
      getMatchBetsSummary(matchId),
      getMatchBans(matchId),
      getWeeklyClown({ excludeMatchId: matchId }),
      getWeeklyClown(),
    ]);

    const winner = match.winnerTeam;
    const all = [...match.teams[1], ...match.teams[2]];
    const mvp = all.find((p) => p.isMvp);
    const dud = all.find((p) => p.isDud);
    const minutes = match.gameLengthMs ? Math.round(match.gameLengthMs / 60000) : null;

    const teamBlock = (team: 1 | 2) =>
      [
        `**Time ${team} (${team === 1 ? "Azul" : "Vermelho"})${team === winner ? " 🏆" : ""}**`,
        ...match.teams[team].map((p, i) => playerLine(p, i)),
      ].join("\n");

    const lines = [
      `🏁 **Partida #${match.id}** — Time ${winner} (${winner === 1 ? "Azul" : "Vermelho"}) venceu${minutes ? ` em ${minutes} min` : ""}!`,
      `⭐ MVP: **${mvp?.name ?? "—"}** · 💩 Pior: **${dud?.name ?? "—"}**`,
      "",
      teamBlock(1),
      "",
      teamBlock(2),
    ];

    if (bans.length > 0) {
      lines.push(
        "",
        `🚫 Bans: ${bans.map((b) => `${b.championName} (por ${b.playerName})`).join(", ")}`,
      );
    }

    if (bets.length > 0) {
      const summary = bets
        .map((b) => {
          const net = (b.payout ?? 0) - b.amount;
          return `${b.playerName} ${net >= 0 ? "+" : ""}${net}`;
        })
        .join(" · ");
      lines.push("", `💰 Apostas: ${summary}`);
    }

    if (clownNow && clownNow.playerId !== clownBefore?.playerId) {
      lines.push(
        "",
        `🤡 Novo palhaço da semana: **${clownNow.name}** (${clownNow.dudCount}x pior da partida em 7 dias).`,
      );
    }

    const facts = lines.join("\n").replace(/\*\*/g, "");
    const recap = await generateGeminiText(buildRecapPrompt(facts));

    const main = lines.join("\n");
    if (!recap) {
      await postDiscordWebhook(main);
      return;
    }

    await db.update(matches).set({ aiRecap: recap }).where(eq(matches.id, matchId));
    const combined = `${main}\n\n🎙️ ${recap}`;
    if (combined.length <= 2000) {
      await postDiscordWebhook(combined);
    } else {
      await postDiscordWebhook(main);
      await postDiscordWebhook(`🎙️ ${recap}`);
    }
  } catch (error) {
    console.error(`[discord] notifyMatchResultToDiscord(#${matchId}):`, error);
  }
}
