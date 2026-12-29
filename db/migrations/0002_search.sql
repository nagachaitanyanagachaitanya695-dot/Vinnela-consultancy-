-- Fast search in any part of the text, also with very many entries.
create extension if not exists pg_trgm;
alter table entries add column words text generated always as (
  lower(name || ' ' || email || ' ' || phone || ' ' || subject || ' ' || school || ' ' || applying)
) stored;
create index entries_words on entries using gin (words gin_trgm_ops);
