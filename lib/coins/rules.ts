export const COIN_TIME_ZONE = "America/Sao_Paulo";

export const COINS_MATCH_PLAYED = 10;
export const COINS_MATCH_WIN = 10;
export const COINS_MVP = 15;
export const COINS_DAILY_FIRST = 20;
/** Só as N primeiras partidas do dia (fuso SP) rendem moedas. */
export const COINS_DAILY_MATCH_CAP = 6;

export const BET_MIN = 10;
export const BET_MAX = 200;

export const PRICE_BAN = 400;
export const PRICE_CAPTAIN = 800;
export const CAPTAIN_COOLDOWN_DAYS = 7;
export const PRICE_TITLE = 250;
export const PRICE_PDL_CONVERSION = 500;
export const PDL_CONVERSION_AMOUNT = 5;
export const PDL_CONVERSION_COOLDOWN_DAYS = 7;
export const PRICE_LANE = 1500;
export const PRICE_PDL_INSURANCE = 2000;

export const LANE_NAMES = ["Topo", "Selva", "Meio", "Atirador", "Suporte"] as const;

export const TITLE_MAX_LENGTH = 24;

export const COIN_REASON_LABELS: Record<string, string> = {
  match_played: "Partida jogada",
  match_win: "Vitória",
  mvp: "MVP",
  daily_first: "Primeira partida do dia",
  bet_stake: "Aposta",
  bet_payout: "Prêmio da aposta",
  bet_refund: "Aposta devolvida",
  buy_ban: "Compra: ban",
  buy_captain: "Compra: capitão",
  buy_title: "Compra: título",
  buy_pdl: "Compra: PDL",
  buy_lane: "Compra: escolher a lane",
  buy_insurance: "Compra: seguro de PDL",
  season_reset: "Nova season",
};
