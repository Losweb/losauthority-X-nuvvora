-- 20261201000122 · Argomenti leva: categorie per le notizie «di interesse vero» (Wesley, 01/12/2026):
-- personaggi, videogiochi, moda, politica.
alter table public.tendenze_leve drop constraint tendenze_leve_categoria_check;
alter table public.tendenze_leve add constraint tendenze_leve_categoria_check check (categoria in (
  'personaggi', 'sport', 'cinema_tv', 'giochi', 'musica', 'moda', 'tecnologia', 'politica',
  'spettacolo', 'evento', 'economia', 'costume', 'cronaca', 'altro'));
