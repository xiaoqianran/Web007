-- Global leaderboard for Rift Swarm (public scores; optional user link).
create table if not exists scores (
  id bigserial primary key,
  player_name text not null,
  user_id text,
  score integer not null check (score >= 0),
  wave integer not null default 1 check (wave >= 1),
  kills integer not null default 0 check (kills >= 0),
  created_at timestamptz not null default now()
);

create index if not exists scores_score_idx on scores (score desc, created_at desc);
create index if not exists scores_user_id_idx on scores (user_id);
