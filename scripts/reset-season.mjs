/**
 * Encerra a season atual via SUPABASE_DB_URL (mesma variável do app):
 * congela o ranking em season_standings, abre a próxima season e zera os PDLs.
 * Uso: node scripts/reset-season.mjs ["Nome da nova season"]
 */
import dotenv from "dotenv";
import postgres from "postgres";

dotenv.config({ path: ".env.local" });
dotenv.config();

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("Defina SUPABASE_DB_URL no .env ou .env.local");
  process.exit(1);
}

const isLocalDb =
  /@(localhost|127\.0\.0\.1)(:|\/)/i.test(url) ||
  process.env.DATABASE_SSL === "disable";
const sql = postgres(url, { ssl: isLocalDb ? false : "require" });

try {
  const next = await sql.begin(async (tx) => {
    const [current] = await tx`
      SELECT id, number FROM seasons
      WHERE ended_at IS NULL
      ORDER BY number DESC
      LIMIT 1
      FOR UPDATE`;
    if (!current) {
      throw new Error("Nenhuma season em andamento. Rode supabase-seasons.sql.");
    }

    await tx`
      INSERT INTO season_standings
        (season_id, player_id, position, score, wins, losses, mvp_count, dud_count)
      SELECT ${current.id}, p.id,
        row_number() OVER (ORDER BY p.score DESC, p.name ASC),
        p.score,
        coalesce(r.wins, 0), coalesce(r.losses, 0),
        coalesce(a.mvps, 0), coalesce(a.duds, 0)
      FROM players p
      LEFT JOIN (
        SELECT mp.player_id,
          count(*) FILTER (WHERE mp.team = m.winner_team) AS wins,
          count(*) FILTER (WHERE mp.team <> m.winner_team) AS losses
        FROM match_players mp
        JOIN matches m ON m.id = mp.match_id
        WHERE m.winner_team IS NOT NULL AND m.season_id = ${current.id}
        GROUP BY mp.player_id
      ) r ON r.player_id = p.id
      LEFT JOIN (
        SELECT ma.player_id,
          count(*) FILTER (WHERE ma.award_type = 'mvp') AS mvps,
          count(*) FILTER (WHERE ma.award_type = 'dud') AS duds
        FROM match_awards ma
        JOIN matches m ON m.id = ma.match_id
        WHERE m.winner_team IS NOT NULL AND m.season_id = ${current.id}
        GROUP BY ma.player_id
      ) a ON a.player_id = p.id
      WHERE coalesce(r.wins, 0) + coalesce(r.losses, 0) > 0 OR p.score <> 0`;

    await tx`UPDATE seasons SET ended_at = now() WHERE id = ${current.id}`;

    const number = current.number + 1;
    const name = process.argv[2]?.trim() || `Season ${number}`;
    const [created] = await tx`
      INSERT INTO seasons (number, name, started_at)
      VALUES (${number}, ${name}, now())
      RETURNING id, name`;

    await tx`
      UPDATE matches SET season_id = ${created.id}
      WHERE season_id = ${current.id} AND winner_team IS NULL`;

    await tx`
      INSERT INTO coin_transactions (player_id, amount, reason)
      SELECT id, -coins, 'season_reset' FROM players WHERE coins <> 0`;
    await tx`UPDATE players SET score = 0, coins = 0`;
    return created;
  });

  console.log(
    `Season arquivada. Nova season aberta: ${next.name}. PDLs e moedas zerados.`,
  );
} catch (e) {
  console.error(e);
  process.exit(1);
} finally {
  await sql.end({ timeout: 5 });
}
