/** Fuso da Person (Brasília). */
export const SEASON_TIME_ZONE = "America/Sao_Paulo";

const DAY_MS = 86_400_000;

function christmasMs(year: number): number {
  return Date.parse(`${year}-12-25T00:00:00-03:00`);
}

/** Natal deste ano; depois do dia 25 passa pro do ano seguinte. */
export function getCountdownTargetMs(nowMs: number = Date.now()): number {
  const year = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: SEASON_TIME_ZONE, year: "numeric" }).format(nowMs),
  );
  const thisYear = christmasMs(year);
  return nowMs < thisYear + DAY_MS ? thisYear : christmasMs(year + 1);
}

export type SeasonCountdownParts = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** true durante o dia 25. */
  ended: boolean;
};

export function getSeasonCountdownParts(
  nowMs: number = Date.now(),
): SeasonCountdownParts {
  const remainingMs = getCountdownTargetMs(nowMs) - nowMs;
  if (remainingMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true };
  }

  const totalSec = Math.floor(remainingMs / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
    ended: false,
  };
}

export const COUNTDOWN_TITLE = "Natal";
export const COUNTDOWN_ENDED_TEXT = "Feliz Natal! Hoje o lobby é por conta do Papai Noel.";
export const SEASON_END_LABEL = "25 de dezembro, 0h (Horário de Brasília)";
