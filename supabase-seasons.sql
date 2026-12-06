-- Seasons arquivadas: o reset passa a encerrar a season (ranking congelado) em vez de apagar partidas.
-- Rode no SQL Editor do Supabase ANTES do deploy.

create table if not exists seasons (
  id serial primary key,
  number integer not null unique,
  name varchar(120) not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists season_standings (
  id serial primary key,
  season_id integer not null references seasons(id) on delete cascade,
  player_id integer not null references players(id) on delete cascade,
  position integer not null,
  score integer not null,
  wins integer not null default 0,
  losses integer not null default 0,
  mvp_count integer not null default 0,
  dud_count integer not null default 0
);

create index if not exists season_standings_season_idx on season_standings(season_id);
create index if not exists season_standings_player_idx on season_standings(player_id);

alter table matches
  add column if not exists season_id integer references seasons(id) on delete set null;

create index if not exists matches_season_idx on matches(season_id);

-- Season em andamento = Season 1, começando na primeira partida existente.
insert into seasons (number, name, started_at)
select 1, 'Season 1', coalesce((select min(created_at) from matches), now())
where not exists (select 1 from seasons);

update matches
set season_id = (select id from seasons where ended_at is null order by number desc limit 1)
where season_id is null;
