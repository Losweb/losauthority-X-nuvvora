-- ============================================================================
-- 20261204000135 · Los-editors: il video di riferimento si carica dalla pagina del sito
--
-- Wesley, 04/12/2026: «il lavoro di analisi deve essere fatto direttamente dal nostro sistema… l'utente lo carica dal
-- sistema». La pagina «I miei stili» carica il file originale (MP4, MOV o WEBM fino a 80 MB) con un link firmato in
-- `analisi/<cliente>/<id>/`; la funzione lo passa a Gemini e lo cancella subito dopo.
-- ============================================================================
update storage.buckets
set file_size_limit = 83886080,
    allowed_mime_types = array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg']
where id = 'los-editors';
