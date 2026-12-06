import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { matches } from "@/lib/db/schema";
import { generateGeminiText } from "@/lib/ai/gemini";
import { DISCORD_COLORS, matchUrl, postDiscordWebhook } from "@/lib/discord/webhook";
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

    const teamName = (team: 1 | 2) => (team === 1 ? "Azul" : "Vermelho");
    const headline = `Time ${winner} (${teamName(winner)}) levou${minutes ? ` em ${minutes} min` : ""}!`;
    const awards = `⭐ MVP: **${mvp?.name ?? "—"}** · 💩 Pior: **${dud?.name ?? "—"}**`;
    const teamLines = (team: 1 | 2) =>
      match.teams[team].map((p, i) => playerLine(p, i)).join("\n");

    const extras: Array<{ name: string; value: string }> = [];
    if (bans.length > 0) {
      extras.push({
        name: "🚫 Bans",
        value: bans.map((b) => `${b.championName} (por ${b.playerName})`).join(", "),
      });
    }
    if (bets.length > 0) {
      extras.push({
        name: "💰 Apostas",
        value: bets
          .map((b) => {
            const net = (b.payout ?? 0) - b.amount;
            return `${b.playerName} ${net >= 0 ? "+" : ""}${net}`;
          })
          .join(" · "),
      });
    }
    if (clownNow && clownNow.playerId !== clownBefore?.playerId) {
      extras.push({
        name: "🤡 Novo palhaço da semana",
        value: `**${clownNow.name}** (${clownNow.dudCount}x pior da partida em 7 dias)`,
      });
    }

    const facts = [
      `Partida #${match.id}: ${headline}`,
      awards,
      "",
      `Time 1 (Azul)${winner === 1 ? " venceu" : ""}`,
      teamLines(1),
      "",
      `Time 2 (Vermelho)${winner === 2 ? " venceu" : ""}`,
      teamLines(2),
      ...extras.flatMap((e) => ["", `${e.name}: ${e.value}`]),
    ]
      .join("\n")
      .replace(/\*\*/g, "");
    const recap = await generateGeminiText(buildRecapPrompt(facts));
    if (recap) {
      await db.update(matches).set({ aiRecap: recap }).where(eq(matches.id, matchId));
    }

    await postDiscordWebhook({
      embeds: [
        {
          title: `🏁 Partida #${match.id} · ${headline}`,
          description: recap ? `${awards}\n\n🎙️ ${recap}` : awards,
          url: matchUrl(match.id),
          color: winner === 1 ? DISCORD_COLORS.blue : DISCORD_COLORS.red,
          fields: [
            {
              name: `🔵 Time 1 · Azul${winner === 1 ? " 🏆" : ""}`,
              value: teamLines(1),
            },
            {
              name: `🔴 Time 2 · Vermelho${winner === 2 ? " 🏆" : ""}`,
              value: teamLines(2),
            },
            ...extras,
          ],
        },
      ],
    });
  } catch (error) {
    console.error(`[discord] notifyMatchResultToDiscord(#${matchId}):`, error);
  }
}
