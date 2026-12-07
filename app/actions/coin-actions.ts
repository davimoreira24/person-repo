"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  captainTickets,
  laneTickets,
  matchBans,
  matchBets,
  matches,
  pdlInsurances,
  players,
} from "@/lib/db/schema";
import { requireWalletIdentity } from "@/lib/coins/identity";
import { grantCoins } from "@/lib/coins/ledger";
import {
  BET_MAX,
  BET_MIN,
  CAPTAIN_COOLDOWN_DAYS,
  LANE_NAMES,
  PDL_CONVERSION_AMOUNT,
  PDL_CONVERSION_COOLDOWN_DAYS,
  PRICE_BAN,
  PRICE_CAPTAIN,
  PRICE_LANE,
  PRICE_PDL_CONVERSION,
  PRICE_PDL_INSURANCE,
  PRICE_TITLE,
  TITLE_MAX_LENGTH,
} from "@/lib/coins/rules";
import {
  cooldownEndsAt,
  getActiveMatchForPlayer,
  getLastPdlConversionAt,
  getLastPurchaseAt,
  hasUnusedCaptainTicket,
  hasUnusedPdlInsurance,
} from "@/lib/queries/wallet";
import { fetchChampionCatalog } from "@/lib/lol/meraki-champions";
import { DISCORD_COLORS, matchUrl, postDiscordWebhook } from "@/lib/discord/webhook";
import { actionErrorMessage } from "@/lib/actions/run";

export type CoinActionResult = { ok: true } | { ok: false; error: string };

function fail(e: unknown): CoinActionResult {
  return { ok: false, error: actionErrorMessage(e, "coins") };
}

function revalidateWallet(token: string, playerId: number, matchId?: number) {
  revalidatePath(`/carteira/${token}`);
  revalidatePath(`/jogador/${playerId}`);
  revalidatePath("/ranking");
  if (matchId) {
    revalidatePath(`/match/${matchId}`);
    revalidatePath(`/match/${matchId}/pre-partida`);
  }
}

async function requireOpenMatch(playerId: number) {
  const active = await getActiveMatchForPlayer(playerId);
  if (!active) {
    throw new Error("Você não está em nenhuma partida aberta.");
  }
  if (!active.preMatchOpen) {
    throw new Error("A pré-partida já foi confirmada; apostas e bans fecharam.");
  }
  return active;
}

const betSchema = z.object({
  token: z.string(),
  amount: z.number().int().min(BET_MIN).max(BET_MAX),
});

export async function placeBetAction(input: unknown): Promise<CoinActionResult> {
  try {
    const parsed = betSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error(`Aposta deve ser entre ${BET_MIN} e ${BET_MAX} moedas.`);
    }
    const { token, amount } = parsed.data;
    const me = await requireWalletIdentity(token);
    const active = await requireOpenMatch(me.playerId);
    if (active.myBet) {
      throw new Error("Você já apostou nesta partida.");
    }

    await db.transaction(async (tx) => {
      const [locked] = await tx
        .select({ loadoutCompletedAt: matches.loadoutCompletedAt })
        .from(matches)
        .where(eq(matches.id, active.matchId))
        .for("update");
      if (locked?.loadoutCompletedAt) {
        throw new Error("A pré-partida acabou de ser confirmada.");
      }
      await tx.insert(matchBets).values({
        matchId: active.matchId,
        playerId: me.playerId,
        team: active.team,
        amount,
      });
      await grantCoins(tx, {
        playerId: me.playerId,
        amount: -amount,
        reason: "bet_stake",
        matchId: active.matchId,
      });
    });

    revalidateWallet(token, me.playerId, active.matchId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const banSchema = z.object({
  token: z.string(),
  championKey: z.string().min(1).max(48),
});

export async function buyBanAction(input: unknown): Promise<CoinActionResult> {
  try {
    const parsed = banSchema.safeParse(input);
    if (!parsed.success) throw new Error("Escolha um campeão.");
    const { token, championKey } = parsed.data;
    const me = await requireWalletIdentity(token);
    const active = await requireOpenMatch(me.playerId);

    if (active.championsRandom) {
      throw new Error("Ban não vale em partida com campeões aleatórios.");
    }
    if (active.bans.some((b) => b.team === active.team)) {
      throw new Error("Seu time já comprou o ban desta partida.");
    }

    const catalog = await fetchChampionCatalog();
    const champion = catalog[championKey];
    if (!champion) throw new Error("Campeão não encontrado.");
    if (active.bans.some((b) => b.championKey === championKey)) {
      throw new Error("Esse campeão já está banido.");
    }

    await db.transaction(async (tx) => {
      await tx.insert(matchBans).values({
        matchId: active.matchId,
        team: active.team,
        playerId: me.playerId,
        championKey,
        championName: champion.name,
      });
      await grantCoins(tx, {
        playerId: me.playerId,
        amount: -PRICE_BAN,
        reason: "buy_ban",
        matchId: active.matchId,
      });
    });

    const enemyTeam = active.team === 1 ? "Time 2 (Vermelho)" : "Time 1 (Azul)";
    await postDiscordWebhook({
      embeds: [
        {
          title: `🚫 Ban comprado na Partida #${active.matchId}`,
          description: `**${me.name}** gastou ${PRICE_BAN} coins e baniu **${champion.name}** do ${enemyTeam}. Chora.`,
          url: matchUrl(active.matchId),
          color: DISCORD_COLORS.yellow,
        },
      ],
    });

    revalidateWallet(token, me.playerId, active.matchId);
    return { ok: true };
  } catch (e) {
    if (e instanceof Error && /match_bans_match_team_uq/.test(e.message)) {
      return { ok: false, error: "Seu time já comprou o ban desta partida." };
    }
    return fail(e);
  }
}

export async function buyCaptainAction(input: unknown): Promise<CoinActionResult> {
  try {
    const token = z.object({ token: z.string() }).parse(input).token;
    const me = await requireWalletIdentity(token);
    if (await hasUnusedCaptainTicket(me.playerId)) {
      throw new Error("Você já tem um ticket de capitão esperando a próxima partida.");
    }
    const availableAt = cooldownEndsAt(
      await getLastPurchaseAt(me.playerId, "buy_captain"),
      CAPTAIN_COOLDOWN_DAYS,
    );
    if (availableAt) {
      throw new Error(`Só dá pra comprar capitão 1x a cada ${CAPTAIN_COOLDOWN_DAYS} dias.`);
    }

    await db.transaction(async (tx) => {
      await grantCoins(tx, {
        playerId: me.playerId,
        amount: -PRICE_CAPTAIN,
        reason: "buy_captain",
      });
      await tx.insert(captainTickets).values({ playerId: me.playerId });
    });

    revalidateWallet(token, me.playerId);
    revalidatePath("/players");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const laneSchema = z.object({
  token: z.string(),
  lane: z.number().int().min(0).max(LANE_NAMES.length - 1),
});

/** Com ticket ainda não usado, só troca a rota (sem cobrar de novo). */
export async function buyLaneAction(input: unknown): Promise<CoinActionResult> {
  try {
    const parsed = laneSchema.safeParse(input);
    if (!parsed.success) throw new Error("Escolha uma rota.");
    const { token, lane } = parsed.data;
    const me = await requireWalletIdentity(token);

    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: laneTickets.id })
        .from(laneTickets)
        .where(and(eq(laneTickets.playerId, me.playerId), isNull(laneTickets.usedMatchId)))
        .for("update");
      if (existing) {
        await tx.update(laneTickets).set({ lane }).where(eq(laneTickets.id, existing.id));
        return;
      }
      await grantCoins(tx, {
        playerId: me.playerId,
        amount: -PRICE_LANE,
        reason: "buy_lane",
      });
      await tx.insert(laneTickets).values({ playerId: me.playerId, lane });
    });

    revalidateWallet(token, me.playerId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function buyPdlInsuranceAction(input: unknown): Promise<CoinActionResult> {
  try {
    const token = z.object({ token: z.string() }).parse(input).token;
    const me = await requireWalletIdentity(token);
    if (await hasUnusedPdlInsurance(me.playerId)) {
      throw new Error("Você já tem um seguro de PDL ativo.");
    }

    await db.transaction(async (tx) => {
      await grantCoins(tx, {
        playerId: me.playerId,
        amount: -PRICE_PDL_INSURANCE,
        reason: "buy_insurance",
      });
      await tx.insert(pdlInsurances).values({ playerId: me.playerId });
    });

    revalidateWallet(token, me.playerId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const titleSchema = z.object({
  token: z.string(),
  title: z.string().trim().min(1).max(TITLE_MAX_LENGTH),
});

export async function buyTitleAction(input: unknown): Promise<CoinActionResult> {
  try {
    const parsed = titleSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error(`Título precisa ter de 1 a ${TITLE_MAX_LENGTH} caracteres.`);
    }
    const { token, title } = parsed.data;
    const me = await requireWalletIdentity(token);

    await db.transaction(async (tx) => {
      await grantCoins(tx, {
        playerId: me.playerId,
        amount: -PRICE_TITLE,
        reason: "buy_title",
      });
      await tx
        .update(players)
        .set({ customTitle: title })
        .where(eq(players.id, me.playerId));
    });

    revalidateWallet(token, me.playerId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function convertPdlAction(input: unknown): Promise<CoinActionResult> {
  try {
    const token = z.object({ token: z.string() }).parse(input).token;
    const me = await requireWalletIdentity(token);

    const last = await getLastPdlConversionAt(me.playerId);
    if (
      last &&
      Date.now() - last.getTime() < PDL_CONVERSION_COOLDOWN_DAYS * 86_400_000
    ) {
      throw new Error("Você já converteu PDL nos últimos 7 dias.");
    }

    await db.transaction(async (tx) => {
      await grantCoins(tx, {
        playerId: me.playerId,
        amount: -PRICE_PDL_CONVERSION,
        reason: "buy_pdl",
      });
      await tx
        .update(players)
        .set({ score: sql`${players.score} + ${PDL_CONVERSION_AMOUNT}` })
        .where(eq(players.id, me.playerId));
    });

    revalidateWallet(token, me.playerId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}