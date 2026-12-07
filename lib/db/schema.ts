import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import type { ParsedRofl } from "../rofl/types";

export const players = pgTable(
  "players",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 80 }).notNull(),
    photoUrl: text("photo_url"),
    score: integer("score").default(0).notNull(),
    /** Riot ID — game name (antes do #). */
    riotGameName: varchar("riot_game_name", { length: 80 }),
    /** Riot ID — tag line (depois do #). */
    riotTagLine: varchar("riot_tag_line", { length: 16 }),
    riotPuuid: varchar("riot_puuid", { length: 128 }),
    /** Plataforma do summoner (ex.: br1). */
    riotPlatform: varchar("riot_platform", { length: 16 }).default("br1"),
    /** Cluster regional Match/Account (ex.: americas). */
    riotRegion: varchar("riot_region", { length: 16 }).default("americas"),
    riotSoloTier: varchar("riot_solo_tier", { length: 24 }),
    riotSoloRank: varchar("riot_solo_rank", { length: 8 }),
    riotSoloLp: integer("riot_solo_lp"),
    riotSoloWins: integer("riot_solo_wins"),
    riotSoloLosses: integer("riot_solo_losses"),
    /** Top masteries: [{ championId, name, level, points, icon }]. */
    riotTopChampions: jsonb("riot_top_champions").$type<
      Array<{
        championId: number;
        name: string;
        level: number;
        points: number;
        icon: string | null;
      }>
    >(),
    riotStatsSyncedAt: timestamp("riot_stats_synced_at", {
      withTimezone: true,
    }),
    /** Saldo de Person Coins (espelho da soma de `coin_transactions`). */
    coins: integer("coins").default(0).notNull(),
    /** Título comprado na loja, exibido embaixo do nome. */
    customTitle: varchar("custom_title", { length: 24 }),
    /** Usuário do Discord vinculado pelo comando /vincular. */
    discordUserId: varchar("discord_user_id", { length: 32 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    nameIdx: index("players_name_idx").on(table.name),
    riotPuuidIdx: index("players_riot_puuid_idx").on(table.riotPuuid),
    discordUserIdx: uniqueIndex("players_discord_user_id_uq").on(table.discordUserId),
  }),
);

/** Fica fora de `players` porque `players` é serializado para o cliente em várias telas. */
export const playerWallets = pgTable("player_wallets", {
  playerId: integer("player_id")
    .primaryKey()
    .references(() => players.id, { onDelete: "cascade" }),
  token: uuid("token").defaultRandom().notNull().unique(),
});

export const coinReasonEnum = pgEnum("coin_reason", [
  "match_played",
  "match_win",
  "mvp",
  "daily_first",
  "bet_stake",
  "bet_payout",
  "bet_refund",
  "buy_ban",
  "buy_captain",
  "buy_title",
  "buy_pdl",
  "season_reset",
  "buy_lane",
  "buy_insurance",
]);

export const gameCards = pgTable(
  "game_cards",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    title: varchar("title", { length: 160 }).notNull(),
    description: text("description").notNull(),
    /** URL pública da arte da carta (opcional). */
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").default(0).notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    slugIdx: index("game_cards_slug_idx").on(table.slug),
    activeIdx: index("game_cards_active_idx").on(table.active),
  }),
);

export const seasons = pgTable("seasons", {
  id: serial("id").primaryKey(),
  number: integer("number").notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  startedAt: timestamp("started_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  /** null = season em andamento (só pode haver uma). */
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

/** Ranking final congelado de uma season encerrada. */
export const seasonStandings = pgTable(
  "season_standings",
  {
    id: serial("id").primaryKey(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    score: integer("score").notNull(),
    wins: integer("wins").default(0).notNull(),
    losses: integer("losses").default(0).notNull(),
    mvpCount: integer("mvp_count").default(0).notNull(),
    dudCount: integer("dud_count").default(0).notNull(),
  },
  (table) => ({
    seasonIdx: index("season_standings_season_idx").on(table.seasonId),
    playerIdx: index("season_standings_player_idx").on(table.playerId),
  }),
);

export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  seasonId: integer("season_id").references(() => seasons.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  winnerTeam: integer("winner_team"),
  votingSessionId: uuid("voting_session_id"),
  /**
   * 'classic' = sorteio simples; 'draft' = capitães escolhem times; 'random_champions' (legado).
   * A regra "campeões aleatórios" agora vive em `champions_random`.
   */
  gameMode: varchar("game_mode", { length: 32 }).default("classic").notNull(),
  /** Regra: sorteia campeão por rota (Meraki). Pode combinar com qualquer modo. */
  championsRandom: boolean("champions_random").default(false).notNull(),
  /** Pré-partida (Bravura / loadout) concluída — null = ainda na tela pré-partida. */
  loadoutCompletedAt: timestamp("loadout_completed_at", { withTimezone: true }),
  /** Cartinha de regra sorteada para esta partida (lobby com “cartas ativas”). */
  selectedGameCardId: integer("selected_game_card_id").references(
    () => gameCards.id,
    { onDelete: "set null" },
  ),
  /** Quando a partida foi encerrada via import de .rofl. */
  roflImportedAt: timestamp("rofl_imported_at", { withTimezone: true }),
  /** Duração da partida em ms (vindo do replay). */
  gameLengthMs: integer("game_length_ms"),
  /** Crônica da partida gerada por IA ao encerrar. */
  aiRecap: text("ai_recap"),
});

export const matchPlayers = pgTable(
  "match_players",
  {
    id: serial("id").primaryKey(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    team: integer("team").notNull(),
    championKey: varchar("champion_key", { length: 48 }),
    championName: varchar("champion_name", { length: 80 }),
    /** KDA importado do .rofl (nullable = partida sem replay). */
    kills: integer("kills"),
    deaths: integer("deaths"),
    assists: integer("assists"),
    /** Opt-in: campeão aleatório na rota + bônus de PDL se o time vencer. */
    bravura: boolean("bravura").default(false).notNull(),
    /** Desafio PDL: dobra ganho/perda do time (+50/−50). Revelado só ao encerrar. */
    challengeActive: boolean("challenge_active").default(false).notNull(),
    /** Link privado único para o jogador ativar/desativar o desafio. */
    challengeToken: uuid("challenge_token").defaultRandom().notNull(),
  },
  (table) => ({
    matchIdx: index("match_players_match_idx").on(table.matchId),
    challengeTokenIdx: index("match_players_challenge_token_idx").on(
      table.challengeToken,
    ),
  }),
);

export const awardTypeEnum = pgEnum("match_award_type", ["mvp", "dud"]);

export const matchAwards = pgTable("match_awards", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id")
    .notNull()
    .references(() => matches.id, { onDelete: "cascade" }),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  awardType: awardTypeEnum("award_type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const votingSessionStatusEnum = pgEnum("voting_session_status", [
  "active",
  "completed",
]);

export const votingSessions = pgTable("voting_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  matchId: integer("match_id")
    .notNull()
    .references(() => matches.id, { onDelete: "cascade" }),
  winnerTeam: integer("winner_team").notNull(),
  status: votingSessionStatusEnum("status").default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const votes = pgTable(
  "votes",
  {
    id: serial("id").primaryKey(),
    votingSessionId: uuid("voting_session_id")
      .notNull()
      .references(() => votingSessions.id, { onDelete: "cascade" }),
    voterToken: uuid("voter_token").notNull(),
    mvpPlayerId: integer("mvp_player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    dudPlayerId: integer("dud_player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    sessionIdx: index("votes_session_idx").on(table.votingSessionId),
    voterIdx: index("votes_voter_idx").on(table.voterToken),
  }),
);

export const coinTransactions = pgTable(
  "coin_transactions",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    matchId: integer("match_id").references(() => matches.id, {
      onDelete: "set null",
    }),
    amount: integer("amount").notNull(),
    reason: coinReasonEnum("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    playerIdx: index("coin_transactions_player_idx").on(
      table.playerId,
      table.createdAt,
    ),
  }),
);

export const matchBets = pgTable(
  "match_bets",
  {
    id: serial("id").primaryKey(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    team: integer("team").notNull(),
    amount: integer("amount").notNull(),
    /** null = ainda não liquidada. */
    payout: integer("payout"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    matchPlayerUnique: uniqueIndex("match_bets_match_player_uq").on(
      table.matchId,
      table.playerId,
    ),
  }),
);

export const matchBans = pgTable(
  "match_bans",
  {
    id: serial("id").primaryKey(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    /** Time de quem comprou; o campeão fica proibido para o time adversário. */
    team: integer("team").notNull(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    championKey: varchar("champion_key", { length: 48 }).notNull(),
    championName: varchar("champion_name", { length: 80 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    matchTeamUnique: uniqueIndex("match_bans_match_team_uq").on(
      table.matchId,
      table.team,
    ),
  }),
);

export const captainTickets = pgTable("captain_tickets", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  usedMatchId: integer("used_match_id").references(() => matches.id, {
    onDelete: "set null",
  }),
});

export const laneTickets = pgTable("lane_tickets", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  /** Índice da rota no time: 0 Topo, 1 Selva, 2 Meio, 3 Atirador, 4 Suporte. */
  lane: integer("lane").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  usedMatchId: integer("used_match_id").references(() => matches.id, {
    onDelete: "set null",
  }),
});

/** Seguro de PDL: só é gasto numa derrota sem Desafio PDL. */
export const pdlInsurances = pgTable("pdl_insurances", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  usedMatchId: integer("used_match_id").references(() => matches.id, {
    onDelete: "set null",
  }),
});

/** Estatísticas de fim de jogo enviadas pelo Person Desktop, já no formato do import de replay. */
export const matchGameReports = pgTable(
  "match_game_reports",
  {
    id: serial("id").primaryKey(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    reporterPlayerId: integer("reporter_player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    lcuGameId: varchar("lcu_game_id", { length: 32 }).notNull(),
    payload: jsonb("payload").$type<ParsedRofl>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    matchReporterUnique: uniqueIndex("match_game_reports_match_reporter_uq").on(
      table.matchId,
      table.reporterPlayerId,
    ),
  }),
);

export const playersRelations = relations(players, ({ many }) => ({
  matchPlayers: many(matchPlayers),
  matchAwards: many(matchAwards),
}));

export const matchesRelations = relations(matches, ({ many, one }) => ({
  matchPlayers: many(matchPlayers),
  awards: many(matchAwards),
  votingSession: one(votingSessions, {
    fields: [matches.votingSessionId],
    references: [votingSessions.id],
  }),
}));

export const matchPlayersRelations = relations(matchPlayers, ({ one }) => ({
  player: one(players, {
    fields: [matchPlayers.playerId],
    references: [players.id],
  }),
  match: one(matches, {
    fields: [matchPlayers.matchId],
    references: [matches.id],
  }),
}));

export const matchAwardsRelations = relations(matchAwards, ({ one }) => ({
  match: one(matches, {
    fields: [matchAwards.matchId],
    references: [matches.id],
  }),
  player: one(players, {
    fields: [matchAwards.playerId],
    references: [players.id],
  }),
}));

export const votingSessionsRelations = relations(
  votingSessions,
  ({ one, many }) => ({
    match: one(matches, {
      fields: [votingSessions.matchId],
      references: [matches.id],
    }),
    votes: many(votes),
  }),
);

export const votesRelations = relations(votes, ({ one }) => ({
  votingSession: one(votingSessions, {
    fields: [votes.votingSessionId],
    references: [votingSessions.id],
  }),
  mvpPlayer: one(players, {
    fields: [votes.mvpPlayerId],
    references: [players.id],
  }),
  dudPlayer: one(players, {
    fields: [votes.dudPlayerId],
    references: [players.id],
  }),
}));

export const schema = {
  players,
  gameCards,
  seasons,
  seasonStandings,
  matches,
  matchPlayers,
  matchAwards,
  votingSessions,
  votes,
  playerWallets,
  coinTransactions,
  matchBets,
  matchBans,
  captainTickets,
  laneTickets,
  pdlInsurances,
};

export type Player = typeof players.$inferSelect;
export type NewPlayer = typeof players.$inferInsert;
export type Match = typeof matches.$inferSelect;
export type MatchPlayer = typeof matchPlayers.$inferSelect;
export type MatchAward = typeof matchAwards.$inferSelect;
export type VotingSession = typeof votingSessions.$inferSelect;
export type Vote = typeof votes.$inferSelect;
export type GameCard = typeof gameCards.$inferSelect;
export type Season = typeof seasons.$inferSelect;
export type SeasonStanding = typeof seasonStandings.$inferSelect;
export type CoinTransaction = typeof coinTransactions.$inferSelect;
export type CoinReason = (typeof coinReasonEnum.enumValues)[number];
export type MatchBet = typeof matchBets.$inferSelect;
export type MatchBan = typeof matchBans.$inferSelect;
export type MatchGameReport = typeof matchGameReports.$inferSelect;

