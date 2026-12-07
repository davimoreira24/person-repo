-- Person Coins (carteira, apostas, loja) + resumo de IA da partida.
-- Rode no SQL Editor do Supabase DEPOIS do supabase-seasons.sql e ANTES do deploy.

alter table players
  add column if not exists coins integer not null default 0,
  add column if not exists custom_title varchar(24);

create table if not exists player_wallets (
  player_id integer primary key references players(id) on delete cascade,
  token uuid not null unique default gen_random_uuid()
);

insert into player_wallets (player_id)
select id from players
on conflict (player_id) do nothing;

do $$ begin
  create type coin_reason as enum (
    'match_played', 'match_win', 'mvp', 'daily_first',
    'bet_stake', 'bet_payout', 'bet_refund',
    'buy_ban', 'buy_captain', 'buy_title', 'buy_pdl',
    'season_reset'
  );
exception when duplicate_object then null; end $$;

create table if not exists coin_transactions (
  id serial primary key,
  player_id integer not null references players(id) on delete cascade,
  match_id integer references matches(id) on delete set null,
  amount integer not null,
  reason coin_reason not null,
  created_at timestamptz not null default now()
);

create index if not exists coin_transactions_player_idx
  on coin_transactions(player_id, created_at);

create table if not exists match_bets (
  id serial primary key,
  match_id integer not null references matches(id) on delete cascade,
  player_id integer not null references players(id) on delete cascade,
  team integer not null,
  amount integer not null,
  payout integer,
  created_at timestamptz not null default now()
);

create unique index if not exists match_bets_match_player_uq
  on match_bets(match_id, player_id);

create table if not exists match_bans (
  id serial primary key,
  match_id integer not null references matches(id) on delete cascade,
  team integer not null,
  player_id integer not null references players(id) on delete cascade,
  champion_key varchar(48) not null,
  champion_name varchar(80) not null,
  created_at timestamptz not null default now()
);

create unique index if not exists match_bans_match_team_uq
  on match_bans(match_id, team);

create table if not exists captain_tickets (
  id serial primary key,
  player_id integer not null references players(id) on delete cascade,
  created_at timestamptz not null default now(),
  used_match_id integer references matches(id) on delete set null
);

alter table matches
  add column if not exists ai_recap text;
