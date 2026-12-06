-- ============================================================================
-- 20261205000143 · Il brand del cliente (Fondamenta → Brand)
--
-- Wesley, 05/12/2026: «ogni cliente quando entra nella scheda [dello stile] potrà selezionare "usa il tuo kit brand",
-- così il regista darà le indicazioni con font, colori e tutte le caratteristiche del brand per ogni cliente»;
-- «mettilo dentro Fondamenta». Il vecchio Kit Brand (migrazioni 51-52) era stato tolto il 26/11 (migrazione 77):
-- questo è più piccolo e serve al montaggio: una riga per cliente con colori, font, handle, logo e tono.
--
--   brand_cliente   id = cliente. Colori in colonne (niente JSON): sfondo, testo, accento, secondario (#RRGGBB).
--                   Font: solo quelli che il motore di los-video sa caricare (stessa lista di `FONT` in
--                   supabase/functions/los-editors/analisi.ts e di src/retention/aspetto.tsx).
--                   logo_path = file nel bucket privato `brand` (<cliente>/logo.<ext>).
--   bucket `brand`  privato, 5 MB, png/jpg/webp/svg; cartella = id del cliente.
-- RLS: il cliente legge e scrive il suo, il team legge tutto; app collegate: niente.
-- ============================================================================

create table public.brand_cliente (
  id              uuid primary key references public.clienti(id) on delete cascade,
  nome_brand      text check (char_length(nome_brand) <= 80),
  handle          text check (handle ~ '^@?[A-Za-z0-9._]{1,40}$'),
  colore_sfondo   text check (colore_sfondo ~ '^#[0-9A-F]{6}$'),
  colore_testo    text check (colore_testo ~ '^#[0-9A-F]{6}$'),
  colore_accento  text check (colore_accento ~ '^#[0-9A-F]{6}$'),
  colore_secondario text check (colore_secondario ~ '^#[0-9A-F]{6}$'),
  font_titoli     text check (font_titoli in ('Proxima', 'Hiragino', 'TikTok Sans', 'Montserrat', 'Inter', 'Poppins', 'Anton', 'Bebas Neue', 'Oswald', 'Archivo Black', 'DM Sans', 'Roboto', 'Playfair Display', 'Instrument Serif', 'Lora')),
  font_testo      text check (font_testo in ('Proxima', 'Hiragino', 'TikTok Sans', 'Montserrat', 'Inter', 'Poppins', 'Anton', 'Bebas Neue', 'Oswald', 'Archivo Black', 'DM Sans', 'Roboto', 'Playfair Display', 'Instrument Serif', 'Lora')),
  logo_path       text check (logo_path is null or logo_path like (id::text || '/%')),
  tono            text check (char_length(tono) <= 600),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
comment on table public.brand_cliente is 'Il brand del cliente per il montaggio (Fondamenta → Brand): colori, font, handle, logo, tono. Lo usa il regista di Los-editors con «Usa il tuo kit brand».';

create trigger set_updated_at before update on public.brand_cliente
  for each row execute procedure extensions.moddatetime (updated_at);

alter table public.brand_cliente enable row level security;
create policy "brand_cliente: lettura propria o team" on public.brand_cliente for select to authenticated
  using (id = (select auth.uid()) or (select private.es_team()));
create policy "brand_cliente: il cliente crea il suo" on public.brand_cliente for insert to authenticated
  with check (id = (select auth.uid()));
create policy "brand_cliente: il cliente modifica il suo" on public.brand_cliente for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "brand_cliente: il cliente elimina il suo" on public.brand_cliente for delete to authenticated
  using (id = (select auth.uid()));
create policy "app collegate: niente" on public.brand_cliente as restrictive for all to authenticated
  using (not (select private.da_app_esterna())) with check (not (select private.da_app_esterna()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand', 'brand', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;
create policy "storage brand: lettura propria o team" on storage.objects for select to authenticated
  using (bucket_id = 'brand' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.es_team())));
create policy "storage brand: cliente carica nella sua cartella" on storage.objects for insert to authenticated
  with check (bucket_id = 'brand' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "storage brand: cliente sostituisce nella sua cartella" on storage.objects for update to authenticated
  using (bucket_id = 'brand' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'brand' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "storage brand: cliente elimina nella sua cartella" on storage.objects for delete to authenticated
  using (bucket_id = 'brand' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Wesley ME: il beige dei video retention di Wesley (05/12/2026: «fallo di colore beige, non viola: il branding»)
insert into public.brand_cliente (id, nome_brand, handle, colore_sfondo, colore_testo, colore_accento, font_titoli, font_testo)
select id, 'Wesley Caicedo', '@wesleycaicedo_', '#D9CFBD', '#111111', '#8C7A5B', 'Montserrat', 'Playfair Display'
from public.clienti where account_personale
on conflict (id) do nothing;
