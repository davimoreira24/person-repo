-- Loja: ticket "Escolher a lane" e "Seguro de PDL".
-- ALTER TYPE ... ADD VALUE não roda dentro de transação em Postgres antigo: rode este arquivo inteiro de uma vez no SQL Editor.
ALTER TYPE coin_reason ADD VALUE IF NOT EXISTS 'buy_lane';
ALTER TYPE coin_reason ADD VALUE IF NOT EXISTS 'buy_insurance';

CREATE TABLE IF NOT EXISTS lane_tickets (
  id serial PRIMARY KEY,
  player_id integer NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  lane integer NOT NULL CHECK (lane BETWEEN 0 AND 4),
  created_at timestamptz NOT NULL DEFAULT now(),
  used_match_id integer REFERENCES matches(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS lane_tickets_unused_idx ON lane_tickets (player_id) WHERE used_match_id IS NULL;

CREATE TABLE IF NOT EXISTS pdl_insurances (
  id serial PRIMARY KEY,
  player_id integer NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  used_match_id integer REFERENCES matches(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS pdl_insurances_unused_idx ON pdl_insurances (player_id) WHERE used_match_id IS NULL;
