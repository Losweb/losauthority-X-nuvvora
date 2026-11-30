-- Piano Stories in più tempi (30/11/2026, Wesley: «sì possiamo dividere»; poi «voglio che si usi Opus 5.5»).
-- Tre chiamate: strategia della settimana (crea) → angoli di ogni giorno (coda) → storie (coda).
-- Prima Aura decide la strategia della settimana con il ragionamento alto (fino a ~2 minuti, nella
-- chiamata «crea» del cliente) e la salva in `strategia_decisa`; poi il database fa ripartire
-- aura-stories, che scrive le storie in una chiamata tutta sua (altri 150 s). Così la strategia
-- non deve più stare nei 55 s che le lasciava la scrittura, e il cliente può anche chiudere la pagina.

alter table public.piano_stories
  add column strategia_decisa jsonb,
  add column scrittura_avviata_il timestamptz;

comment on column public.piano_stories.strategia_decisa is
  'La strategia decisa nel primo tempo (diagnosi, obiettivo, arco, giorni con angolo e filo), letta dal secondo tempo che scrive le storie. {} = strategia non riuscita: le storie si scrivono in un tempo solo. La scrive solo aura-stories (service role).';
comment on column public.piano_stories.scrittura_avviata_il is
  'Quando aura-stories ha preso il piano per scrivere le storie: evita due scritture insieme; dopo 4 minuti la rete di sicurezza può riprenderlo.';

-- Appena la strategia è salvata parte la scrittura (pg_net manda la richiesta dopo il commit).
-- security definer: l'update arriva dal service role di aura-stories, che non può eseguire
-- private.chiama_edge_function (prima prova del 30/11/2026: «permission denied»).
create or replace function private.piano_stories_scrivi()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Parte a ogni passo: strategia salvata (→ angoli) e strategia con gli angoli (→ storie).
  if new.stato = 'in_corso' and new.strategia_decisa is not null and new.strategia_decisa is distinct from old.strategia_decisa then
    perform private.chiama_edge_function('aura-stories');
  end if;
  return null;
end;
$$;
revoke execute on function private.piano_stories_scrivi() from public, anon, authenticated;

create trigger piano_stories_scrivi after update of strategia_decisa on public.piano_stories
  for each row execute function private.piano_stories_scrivi();

-- Rete di sicurezza: riprende una scrittura caduta e chiude in errore i piani fermi da 20 minuti.
select cron.schedule('aura-stories-coda', '*/5 * * * *', $$select private.chiama_edge_function('aura-stories')$$);
