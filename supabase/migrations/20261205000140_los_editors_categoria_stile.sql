-- Los-editors: categoria dello stile (05/12/2026, Wesley: «dividi per categoria, con "Personaggio" e "Solo voce"»).
-- personaggio = chi parla compare nel video (girato); solo_voce = il video è tutto grafica sopra la voce.
-- Per gli stili da un video la sceglie la funzione dall'esito dell'analisi (permessi senza girato → solo_voce).
alter table public.los_stili add column if not exists categoria text not null default 'personaggio'
  check (categoria in ('personaggio', 'solo_voce'));
comment on column public.los_stili.categoria is 'personaggio (chi parla compare) | solo_voce (solo grafica sopra la voce): la pagina divide gli stili così';
update public.los_stili set categoria = 'solo_voce' where slug = 'motion-bianco-e-nero-d90d';
