-- Person Desktop: estatísticas de fim de jogo enviadas pelo app.
-- Rodar depois de supabase-seasons.sql e supabase-season-features.sql.

create table if not exists public.match_game_reports (
  id serial primary key,
  match_id integer not null references public.matches(id) on delete cascade,
  reporter_player_id integer not null references public.players(id) on delete cascade,
  lcu_game_id varchar(32) not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create unique index if not exists match_game_reports_match_reporter_uq
  on public.match_game_reports (match_id, reporter_player_id);
