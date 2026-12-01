-- ============================================================================
-- 20261201000123 · Argomenti leva in due passaggi: prima le notizie, poi cuore e angoli
--
-- Wesley, 01/12/2026: «gli angoli sono molto deboli, la virata troppo forzata, senza capire la morale e
-- il contesto vero, e troppo specifico». Aura ora lavora in due tempi:
--   1. sceglie le notizie e le racconta come ne parla la gente (leve_stato in_corso → angoli);
--   2. per ognuna trova il «cuore» (cosa sente la gente, la morale) e da lì 3 angoli diversi
--      (angoli → angoli_in_corso → fatte), con più ragionamento, in una chiamata sua.
-- Il secondo tempo parte da solo: il trigger richiama la funzione quando le notizie sono scelte.
-- `angoli` è jsonb: tre oggetti {tipo, idea, esempio} che si leggono e scrivono insieme (come le forme
-- di avatar e stories), non dati da interrogare.
-- ============================================================================

alter table public.tendenze_leve
  add column cuore text check (char_length(cuore) <= 600),
  add column angoli jsonb not null default '[]'::jsonb check (jsonb_typeof(angoli) = 'array' and jsonb_array_length(angoli) <= 4),
  alter column come_usarla drop not null;
comment on column public.tendenze_leve.cuore is 'Cosa sente davvero la gente davanti a questa notizia, la morale o la tensione: da qui partono gli angoli.';
comment on column public.tendenze_leve.angoli is 'Fino a 3-4 angoli diversi per agganciare la notizia al proprio lavoro: [{tipo, idea, esempio}], scritti da Aura nel secondo passaggio.';

alter table public.tendenze_settimane drop constraint tendenze_settimane_leve_stato_check;
alter table public.tendenze_settimane add constraint tendenze_settimane_leve_stato_check
  check (leve_stato in ('da_fare', 'in_corso', 'angoli', 'angoli_in_corso', 'fatte', 'errore'));

-- Notizie scelte → parte subito il secondo passaggio (pg_net manda la richiesta dopo il commit).
create function private.tendenze_leve_angoli() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.leve_stato = 'angoli' and old.leve_stato is distinct from 'angoli' then
    perform private.chiama_edge_function('tendenze');
  end if;
  return null;
end;
$$;
revoke execute on function private.tendenze_leve_angoli() from public, anon, authenticated;
create trigger tendenze_leve_angoli after update of leve_stato on public.tendenze_settimane
  for each row execute function private.tendenze_leve_angoli();
