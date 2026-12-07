-- Vínculo jogador ↔ usuário do Discord (comando /vincular do bot).
ALTER TABLE players ADD COLUMN IF NOT EXISTS discord_user_id varchar(32);
CREATE UNIQUE INDEX IF NOT EXISTS players_discord_user_id_uq ON players (discord_user_id);
