export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      analisi: {
        Row: {
          cliente_id: string
          contenuto: string
          created_at: string
          generato_il: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          contenuto: string
          created_at?: string
          generato_il?: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          contenuto?: string
          created_at?: string
          generato_il?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "analisi_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analisi_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      argomenti: {
        Row: {
          created_at: string
          descrizione: string | null
          id: string
          nome: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          descrizione?: string | null
          id?: string
          nome: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          descrizione?: string | null
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      attivita_team: {
        Row: {
          azione: string
          cliente_id: string | null
          created_at: string
          descrizione: string
          entita: string | null
          entita_id: string | null
          id: number
          utente_id: string | null
          utente_nome: string
        }
        Insert: {
          azione: string
          cliente_id?: string | null
          created_at?: string
          descrizione: string
          entita?: string | null
          entita_id?: string | null
          id?: never
          utente_id?: string | null
          utente_nome?: string
        }
        Update: {
          azione?: string
          cliente_id?: string | null
          created_at?: string
          descrizione?: string
          entita?: string | null
          entita_id?: string | null
          id?: never
          utente_id?: string | null
          utente_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "attivita_team_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attivita_team_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      aura_confronti: {
        Row: {
          cache_lettura_tokens: number
          cache_scrittura_tokens: number
          created_at: string
          effort: string | null
          funzione: string
          id: string
          input_tokens: number
          millisecondi: number | null
          modello: string
          modello_originale: string
          output_tokens: number
          testo: string | null
          testo_originale: string | null
          user_id: string | null
        }
        Insert: {
          cache_lettura_tokens?: number
          cache_scrittura_tokens?: number
          created_at?: string
          effort?: string | null
          funzione: string
          id?: string
          input_tokens?: number
          millisecondi?: number | null
          modello: string
          modello_originale: string
          output_tokens?: number
          testo?: string | null
          testo_originale?: string | null
          user_id?: string | null
        }
        Update: {
          cache_lettura_tokens?: number
          cache_scrittura_tokens?: number
          created_at?: string
          effort?: string | null
          funzione?: string
          id?: string
          input_tokens?: number
          millisecondi?: number | null
          modello?: string
          modello_originale?: string
          output_tokens?: number
          testo?: string | null
          testo_originale?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      aura_conoscenza: {
        Row: {
          ambito: string
          attivo: boolean
          contenuto: string
          created_at: string
          id: string
          ordine: number
          titolo: string
          updated_at: string
        }
        Insert: {
          ambito?: string
          attivo?: boolean
          contenuto: string
          created_at?: string
          id?: string
          ordine?: number
          titolo: string
          updated_at?: string
        }
        Update: {
          ambito?: string
          attivo?: boolean
          contenuto?: string
          created_at?: string
          id?: string
          ordine?: number
          titolo?: string
          updated_at?: string
        }
        Relationships: []
      }
      aura_consumi: {
        Row: {
          cache_lettura_tokens: number
          cache_scrittura_tokens: number
          created_at: string
          funzione: string
          id: number
          input_tokens: number
          modello: string
          output_tokens: number
          user_id: string | null
        }
        Insert: {
          cache_lettura_tokens?: number
          cache_scrittura_tokens?: number
          created_at?: string
          funzione: string
          id?: never
          input_tokens?: number
          modello: string
          output_tokens?: number
          user_id?: string | null
        }
        Update: {
          cache_lettura_tokens?: number
          cache_scrittura_tokens?: number
          created_at?: string
          funzione?: string
          id?: never
          input_tokens?: number
          modello?: string
          output_tokens?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aura_consumi_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      aura_crediti_extra: {
        Row: {
          created_at: string
          creato_da: string | null
          crediti: number
          id: string
          mese: string
          nota: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          creato_da?: string | null
          crediti: number
          id?: string
          mese: string
          nota?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          creato_da?: string | null
          crediti?: number
          id?: string
          mese?: string
          nota?: string | null
          user_id?: string
        }
        Relationships: []
      }
      aura_usage: {
        Row: {
          created_at: string
          id: number
          scope: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: never
          scope?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          scope?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar: {
        Row: {
          arrivo: string | null
          chi_segue: string[]
          cliente_id: string
          completato_il: string | null
          contesto: string | null
          cosa_manca: string | null
          created_at: string
          credenze_limitanti: string[]
          desiderio_emotivo: string | null
          desiderio_pratico: string | null
          dolori_profondi: string[]
          dolori_superficie: string[]
          dove_cerca: string | null
          eta: string | null
          frase: string | null
          genere: string | null
          id: string
          linguaggio: string[]
          modello: string | null
          momento: string | null
          nemico: string | null
          nome: string | null
          obiezioni: string[]
          origine: string | null
          piattaforme: string[]
          ponte: string | null
          settore: string | null
          situazione: string | null
          snapshot: string | null
          stato: string
          trigger_acquisto: string[]
          updated_at: string
        }
        Insert: {
          arrivo?: string | null
          chi_segue?: string[]
          cliente_id: string
          completato_il?: string | null
          contesto?: string | null
          cosa_manca?: string | null
          created_at?: string
          credenze_limitanti?: string[]
          desiderio_emotivo?: string | null
          desiderio_pratico?: string | null
          dolori_profondi?: string[]
          dolori_superficie?: string[]
          dove_cerca?: string | null
          eta?: string | null
          frase?: string | null
          genere?: string | null
          id?: string
          linguaggio?: string[]
          modello?: string | null
          momento?: string | null
          nemico?: string | null
          nome?: string | null
          obiezioni?: string[]
          origine?: string | null
          piattaforme?: string[]
          ponte?: string | null
          settore?: string | null
          situazione?: string | null
          snapshot?: string | null
          stato?: string
          trigger_acquisto?: string[]
          updated_at?: string
        }
        Update: {
          arrivo?: string | null
          chi_segue?: string[]
          cliente_id?: string
          completato_il?: string | null
          contesto?: string | null
          cosa_manca?: string | null
          created_at?: string
          credenze_limitanti?: string[]
          desiderio_emotivo?: string | null
          desiderio_pratico?: string | null
          dolori_profondi?: string[]
          dolori_superficie?: string[]
          dove_cerca?: string | null
          eta?: string | null
          frase?: string | null
          genere?: string | null
          id?: string
          linguaggio?: string[]
          modello?: string | null
          momento?: string | null
          nemico?: string | null
          nome?: string | null
          obiezioni?: string[]
          origine?: string | null
          piattaforme?: string[]
          ponte?: string | null
          settore?: string | null
          situazione?: string | null
          snapshot?: string | null
          stato?: string
          trigger_acquisto?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar_diagnosi: {
        Row: {
          avatar_id: string
          come_usarlo: string | null
          created_at: string
          criticita: string[]
          da_validare: string[]
          punti_forza: string[]
          quadro: string | null
          quanto_ristretto: string | null
          updated_at: string
        }
        Insert: {
          avatar_id: string
          come_usarlo?: string | null
          created_at?: string
          criticita?: string[]
          da_validare?: string[]
          punti_forza?: string[]
          quadro?: string | null
          quanto_ristretto?: string | null
          updated_at?: string
        }
        Update: {
          avatar_id?: string
          come_usarlo?: string | null
          created_at?: string
          criticita?: string[]
          da_validare?: string[]
          punti_forza?: string[]
          quadro?: string | null
          quanto_ristretto?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_diagnosi_avatar_id_fkey"
            columns: ["avatar_id"]
            isOneToOne: true
            referencedRelation: "avatar"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar_mappa: {
        Row: {
          arrivo: Json | null
          cliente_id: string
          convertita: boolean
          created_at: string
          da_verificare: Json
          esempi: Json
          fuori: Json
          id: string
          modello: string | null
          offerta_da_costruire: boolean
          passo: string
          ponte: Json
          principale_perche: Json | null
          proporzione: Json | null
          rivista_da: string | null
          rivista_il: string | null
          stato: string
          tipo: string | null
          updated_at: string
        }
        Insert: {
          arrivo?: Json | null
          cliente_id: string
          convertita?: boolean
          created_at?: string
          da_verificare?: Json
          esempi?: Json
          fuori?: Json
          id?: string
          modello?: string | null
          offerta_da_costruire?: boolean
          passo?: string
          ponte?: Json
          principale_perche?: Json | null
          proporzione?: Json | null
          rivista_da?: string | null
          rivista_il?: string | null
          stato?: string
          tipo?: string | null
          updated_at?: string
        }
        Update: {
          arrivo?: Json | null
          cliente_id?: string
          convertita?: boolean
          created_at?: string
          da_verificare?: Json
          esempi?: Json
          fuori?: Json
          id?: string
          modello?: string | null
          offerta_da_costruire?: boolean
          passo?: string
          ponte?: Json
          principale_perche?: Json | null
          proporzione?: Json | null
          rivista_da?: string | null
          rivista_il?: string | null
          stato?: string
          tipo?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_mappa_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_mappa_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_mappa_rivista_da_fkey"
            columns: ["rivista_da"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar_mappa_messaggi: {
        Row: {
          cliente_id: string
          contenuto: string
          created_at: string
          errore: string | null
          id: string
          mappa_id: string
          modello: string | null
          ruolo: string
          stato: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          mappa_id: string
          modello?: string | null
          ruolo: string
          stato?: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          mappa_id?: string
          modello?: string | null
          ruolo?: string
          stato?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_mappa_messaggi_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_mappa_messaggi_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_mappa_messaggi_mappa_id_fkey"
            columns: ["mappa_id"]
            isOneToOne: false
            referencedRelation: "avatar_mappa"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar_messaggi: {
        Row: {
          avatar_id: string
          contenuto: string
          created_at: string
          errore: string | null
          id: string
          modello: string | null
          ruolo: string
          stato: string
          updated_at: string
        }
        Insert: {
          avatar_id: string
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          ruolo: string
          stato?: string
          updated_at?: string
        }
        Update: {
          avatar_id?: string
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          ruolo?: string
          stato?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_messaggi_avatar_id_fkey"
            columns: ["avatar_id"]
            isOneToOne: false
            referencedRelation: "avatar"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar_scheda: {
        Row: {
          cliente_id: string
          contenuto: Json
          created_at: string
          id: string
          mappa_id: string
          ordine: number
          partenza: Json
          principale: boolean
          updated_at: string
        }
        Insert: {
          cliente_id: string
          contenuto?: Json
          created_at?: string
          id?: string
          mappa_id: string
          ordine: number
          partenza?: Json
          principale?: boolean
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          contenuto?: Json
          created_at?: string
          id?: string
          mappa_id?: string
          ordine?: number
          partenza?: Json
          principale?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_scheda_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_scheda_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_scheda_mappa_id_fkey"
            columns: ["mappa_id"]
            isOneToOne: false
            referencedRelation: "avatar_mappa"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_cliente: {
        Row: {
          colore_accento: string | null
          colore_secondario: string | null
          colore_sfondo: string | null
          colore_testo: string | null
          created_at: string
          font_testo: string | null
          font_titoli: string | null
          handle: string | null
          id: string
          logo_path: string | null
          nome_brand: string | null
          tono: string | null
          updated_at: string
        }
        Insert: {
          colore_accento?: string | null
          colore_secondario?: string | null
          colore_sfondo?: string | null
          colore_testo?: string | null
          created_at?: string
          font_testo?: string | null
          font_titoli?: string | null
          handle?: string | null
          id: string
          logo_path?: string | null
          nome_brand?: string | null
          tono?: string | null
          updated_at?: string
        }
        Update: {
          colore_accento?: string | null
          colore_secondario?: string | null
          colore_sfondo?: string | null
          colore_testo?: string | null
          created_at?: string
          font_testo?: string | null
          font_titoli?: string | null
          handle?: string | null
          id?: string
          logo_path?: string | null
          nome_brand?: string | null
          tono?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      chiamate: {
        Row: {
          cliente_id: string | null
          created_at: string
          fathom_recording_id: string | null
          id: string
          piano_avviato_il: string | null
          piano_errore: string | null
          piano_generato_il: string | null
          piano_stato: string | null
          piano_tentativi: number
          registrata_il: string | null
          riassunto: string | null
          riassunto_originale: string | null
          share_url: string | null
          titolo: string | null
          trascrizione: string | null
          updated_at: string
        }
        Insert: {
          cliente_id?: string | null
          created_at?: string
          fathom_recording_id?: string | null
          id?: string
          piano_avviato_il?: string | null
          piano_errore?: string | null
          piano_generato_il?: string | null
          piano_stato?: string | null
          piano_tentativi?: number
          registrata_il?: string | null
          riassunto?: string | null
          riassunto_originale?: string | null
          share_url?: string | null
          titolo?: string | null
          trascrizione?: string | null
          updated_at?: string
        }
        Update: {
          cliente_id?: string | null
          created_at?: string
          fathom_recording_id?: string | null
          id?: string
          piano_avviato_il?: string | null
          piano_errore?: string | null
          piano_generato_il?: string | null
          piano_stato?: string | null
          piano_tentativi?: number
          registrata_il?: string | null
          riassunto?: string | null
          riassunto_originale?: string | null
          share_url?: string | null
          titolo?: string | null
          trascrizione?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chiamate_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chiamate_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      chiamate_azioni: {
        Row: {
          chiamata_id: string
          completata: boolean
          created_at: string
          id: string
          ordine: number
          testo: string
          updated_at: string
        }
        Insert: {
          chiamata_id: string
          completata?: boolean
          created_at?: string
          id?: string
          ordine?: number
          testo: string
          updated_at?: string
        }
        Update: {
          chiamata_id?: string
          completata?: boolean
          created_at?: string
          id?: string
          ordine?: number
          testo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chiamate_azioni_chiamata_id_fkey"
            columns: ["chiamata_id"]
            isOneToOne: false
            referencedRelation: "chiamate"
            referencedColumns: ["id"]
          },
        ]
      }
      clienti: {
        Row: {
          account_personale: boolean
          created_at: string
          da_attivare: boolean
          data_fine: string | null
          data_inizio: string | null
          fase: string
          hub_creato_il: string | null
          id: string
          instagram: string | null
          instagram_sync_errore: string | null
          instagram_sync_il: string | null
          note: string | null
          notion_hub_url: string | null
          onboarding_completato_il: string | null
          ore_operative: number | null
          profilo: string | null
          prossima_call: string | null
          prossima_call_source: string | null
          scadenza_avvisata: string | null
          stato_onboarding: string
          tags: string[]
          telefono: string | null
          tiktok: string | null
          updated_at: string
        }
        Insert: {
          account_personale?: boolean
          created_at?: string
          da_attivare?: boolean
          data_fine?: string | null
          data_inizio?: string | null
          fase?: string
          hub_creato_il?: string | null
          id: string
          instagram?: string | null
          instagram_sync_errore?: string | null
          instagram_sync_il?: string | null
          note?: string | null
          notion_hub_url?: string | null
          onboarding_completato_il?: string | null
          ore_operative?: number | null
          profilo?: string | null
          prossima_call?: string | null
          prossima_call_source?: string | null
          scadenza_avvisata?: string | null
          stato_onboarding?: string
          tags?: string[]
          telefono?: string | null
          tiktok?: string | null
          updated_at?: string
        }
        Update: {
          account_personale?: boolean
          created_at?: string
          da_attivare?: boolean
          data_fine?: string | null
          data_inizio?: string | null
          fase?: string
          hub_creato_il?: string | null
          id?: string
          instagram?: string | null
          instagram_sync_errore?: string | null
          instagram_sync_il?: string | null
          note?: string | null
          notion_hub_url?: string | null
          onboarding_completato_il?: string | null
          ore_operative?: number | null
          profilo?: string | null
          prossima_call?: string | null
          prossima_call_source?: string | null
          scadenza_avvisata?: string | null
          stato_onboarding?: string
          tags?: string[]
          telefono?: string | null
          tiktok?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clienti_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_messaggi: {
        Row: {
          cliente_id: string
          contenuto: string
          created_at: string
          errore: string | null
          id: string
          lezioni_capitoli: string[]
          lezioni_ids: string[]
          modello: string | null
          ruolo: string
          scoperta: boolean
          stato: string
          updated_at: string
          valutata_il: string | null
          valutazione: number | null
        }
        Insert: {
          cliente_id: string
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          lezioni_capitoli?: string[]
          lezioni_ids?: string[]
          modello?: string | null
          ruolo: string
          scoperta?: boolean
          stato?: string
          updated_at?: string
          valutata_il?: string | null
          valutazione?: number | null
        }
        Update: {
          cliente_id?: string
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          lezioni_capitoli?: string[]
          lezioni_ids?: string[]
          modello?: string | null
          ruolo?: string
          scoperta?: boolean
          stato?: string
          updated_at?: string
          valutata_il?: string | null
          valutazione?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "coach_messaggi_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_messaggi_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_prove: {
        Row: {
          cliente_id: string
          created_at: string
          domanda: string
          errore: string | null
          giro: string
          id: string
          lezioni: Json
          metodo_hash: string | null
          modello: string | null
          ordine: number
          risposta: string | null
          scoperta: boolean
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          domanda: string
          errore?: string | null
          giro: string
          id?: string
          lezioni?: Json
          metodo_hash?: string | null
          modello?: string | null
          ordine: number
          risposta?: string | null
          scoperta?: boolean
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          domanda?: string
          errore?: string | null
          giro?: string
          id?: string
          lezioni?: Json
          metodo_hash?: string | null
          modello?: string | null
          ordine?: number
          risposta?: string | null
          scoperta?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_prove_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_prove_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_riassunti: {
        Row: {
          cliente_id: string
          created_at: string
          fonte_hash: string
          modello: string | null
          riassunto: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          fonte_hash: string
          modello?: string | null
          riassunto: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          fonte_hash?: string
          modello?: string | null
          riassunto?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_riassunti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_riassunti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      compiti: {
        Row: {
          chiamata_id: string | null
          cliente_id: string
          completato_il: string | null
          created_at: string
          creato_da: string | null
          id: string
          link_skool: string | null
          nota_skool: string | null
          ordine: number
          origine: string
          padre_id: string | null
          pagina: string | null
          stato: string
          testo: string
          updated_at: string
        }
        Insert: {
          chiamata_id?: string | null
          cliente_id: string
          completato_il?: string | null
          created_at?: string
          creato_da?: string | null
          id?: string
          link_skool?: string | null
          nota_skool?: string | null
          ordine?: number
          origine?: string
          padre_id?: string | null
          pagina?: string | null
          stato?: string
          testo: string
          updated_at?: string
        }
        Update: {
          chiamata_id?: string | null
          cliente_id?: string
          completato_il?: string | null
          created_at?: string
          creato_da?: string | null
          id?: string
          link_skool?: string | null
          nota_skool?: string | null
          ordine?: number
          origine?: string
          padre_id?: string | null
          pagina?: string | null
          stato?: string
          testo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compiti_chiamata_id_fkey"
            columns: ["chiamata_id"]
            isOneToOne: false
            referencedRelation: "chiamate"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compiti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compiti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compiti_creato_da_fkey"
            columns: ["creato_da"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compiti_padre_id_fkey"
            columns: ["padre_id"]
            isOneToOne: false
            referencedRelation: "compiti"
            referencedColumns: ["id"]
          },
        ]
      }
      content_series: {
        Row: {
          cliente_id: string
          contenuto: Json
          created_at: string
          errore: string | null
          id: string
          modello: string | null
          richiesta: string | null
          stato: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          contenuto?: Json
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          richiesta?: string | null
          stato?: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          contenuto?: Json
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          richiesta?: string | null
          stato?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_series_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_series_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      contenuti: {
        Row: {
          cliente_id: string
          created_at: string
          creato_da: string | null
          descrizione: string | null
          drive_url: string | null
          id: string
          instagram_stato: string
          note: string | null
          ora_prevista: string | null
          ordine: number
          pubblicato_il: string | null
          pubblicazione_prevista: string | null
          riferimenti: string[]
          script: string | null
          stato: string
          tiktok_stato: string
          tipologia_id: string | null
          titolo: string
          updated_at: string
          youtube_stato: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          creato_da?: string | null
          descrizione?: string | null
          drive_url?: string | null
          id?: string
          instagram_stato?: string
          note?: string | null
          ora_prevista?: string | null
          ordine?: number
          pubblicato_il?: string | null
          pubblicazione_prevista?: string | null
          riferimenti?: string[]
          script?: string | null
          stato?: string
          tiktok_stato?: string
          tipologia_id?: string | null
          titolo: string
          updated_at?: string
          youtube_stato?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          creato_da?: string | null
          descrizione?: string | null
          drive_url?: string | null
          id?: string
          instagram_stato?: string
          note?: string | null
          ora_prevista?: string | null
          ordine?: number
          pubblicato_il?: string | null
          pubblicazione_prevista?: string | null
          riferimenti?: string[]
          script?: string | null
          stato?: string
          tiktok_stato?: string
          tipologia_id?: string | null
          titolo?: string
          updated_at?: string
          youtube_stato?: string
        }
        Relationships: [
          {
            foreignKeyName: "contenuti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contenuti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contenuti_creato_da_fkey"
            columns: ["creato_da"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contenuti_tipologia_id_fkey"
            columns: ["tipologia_id"]
            isOneToOne: false
            referencedRelation: "tipologie_contenuto"
            referencedColumns: ["id"]
          },
        ]
      }
      contratti: {
        Row: {
          annullato_il: string | null
          aperto_il: string | null
          attivato_il: string | null
          attivazione_consegne: string[]
          cliente_email: string | null
          cliente_id: string | null
          cliente_nome: string | null
          compilato_il: string | null
          created_at: string
          creato_da: string | null
          dati: Json
          documento: Json | null
          durata_mesi: number
          fattura_id: string | null
          firma_clausole: Json | null
          firma_contratto: Json | null
          firma_fornitore: Json | null
          firma_ip: string | null
          firma_user_agent: string | null
          firmato_il: string | null
          id: string
          informativa_letta_il: string | null
          lead_id: string | null
          modello: string | null
          modello_contratto: string
          note: string | null
          offerta_id: string | null
          offerta_nome: string | null
          pagato_il: string | null
          pdf_path: string | null
          pdf_sha256: string | null
          prezzo: number
          programma: string
          recesso_fino_al: string | null
          scade_il: string | null
          stato: string
          testo_sha256: string | null
          tipo: string | null
          token: string
          updated_at: string
        }
        Insert: {
          annullato_il?: string | null
          aperto_il?: string | null
          attivato_il?: string | null
          attivazione_consegne?: string[]
          cliente_email?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          compilato_il?: string | null
          created_at?: string
          creato_da?: string | null
          dati?: Json
          documento?: Json | null
          durata_mesi: number
          fattura_id?: string | null
          firma_clausole?: Json | null
          firma_contratto?: Json | null
          firma_fornitore?: Json | null
          firma_ip?: string | null
          firma_user_agent?: string | null
          firmato_il?: string | null
          id?: string
          informativa_letta_il?: string | null
          lead_id?: string | null
          modello?: string | null
          modello_contratto: string
          note?: string | null
          offerta_id?: string | null
          offerta_nome?: string | null
          pagato_il?: string | null
          pdf_path?: string | null
          pdf_sha256?: string | null
          prezzo: number
          programma: string
          recesso_fino_al?: string | null
          scade_il?: string | null
          stato?: string
          testo_sha256?: string | null
          tipo?: string | null
          token: string
          updated_at?: string
        }
        Update: {
          annullato_il?: string | null
          aperto_il?: string | null
          attivato_il?: string | null
          attivazione_consegne?: string[]
          cliente_email?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          compilato_il?: string | null
          created_at?: string
          creato_da?: string | null
          dati?: Json
          documento?: Json | null
          durata_mesi?: number
          fattura_id?: string | null
          firma_clausole?: Json | null
          firma_contratto?: Json | null
          firma_fornitore?: Json | null
          firma_ip?: string | null
          firma_user_agent?: string | null
          firmato_il?: string | null
          id?: string
          informativa_letta_il?: string | null
          lead_id?: string | null
          modello?: string | null
          modello_contratto?: string
          note?: string | null
          offerta_id?: string | null
          offerta_nome?: string | null
          pagato_il?: string | null
          pdf_path?: string | null
          pdf_sha256?: string | null
          prezzo?: number
          programma?: string
          recesso_fino_al?: string | null
          scade_il?: string | null
          stato?: string
          testo_sha256?: string | null
          tipo?: string | null
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contratti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratti_creato_da_fkey"
            columns: ["creato_da"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratti_fattura_id_fkey"
            columns: ["fattura_id"]
            isOneToOne: false
            referencedRelation: "fatture"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratti_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratti_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratti_offerta_id_fkey"
            columns: ["offerta_id"]
            isOneToOne: false
            referencedRelation: "offerte"
            referencedColumns: ["id"]
          },
        ]
      }
      contratti_impostazioni: {
        Row: {
          firma: Json | null
          firma_salvata_il: string | null
          id: boolean
          istruzioni_pagamento: string | null
          telefono_fornitore: string | null
          updated_at: string
        }
        Insert: {
          firma?: Json | null
          firma_salvata_il?: string | null
          id?: boolean
          istruzioni_pagamento?: string | null
          telefono_fornitore?: string | null
          updated_at?: string
        }
        Update: {
          firma?: Json | null
          firma_salvata_il?: string | null
          id?: boolean
          istruzioni_pagamento?: string | null
          telefono_fornitore?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      crm_accessi_assistenza: {
        Row: {
          accesso_il: string
          cliente_id: string
          contatti_visti: number
          id: string
          motivo: string
          operatore_id: string
          operatore_nome: string | null
          operatore_ruolo: string | null
        }
        Insert: {
          accesso_il?: string
          cliente_id: string
          contatti_visti?: number
          id?: string
          motivo: string
          operatore_id: string
          operatore_nome?: string | null
          operatore_ruolo?: string | null
        }
        Update: {
          accesso_il?: string
          cliente_id?: string
          contatti_visti?: number
          id?: string
          motivo?: string
          operatore_id?: string
          operatore_nome?: string | null
          operatore_ruolo?: string | null
        }
        Relationships: []
      }
      crm_accettazioni: {
        Row: {
          accettato_il: string
          accettazione_id: string
          documento: string
          documento_id: string
          email: string | null
          id: string
          testo_caselle: string[]
          user_id: string
          versione: number
          versione_documento: number
        }
        Insert: {
          accettato_il?: string
          accettazione_id: string
          documento: string
          documento_id: string
          email?: string | null
          id?: string
          testo_caselle: string[]
          user_id: string
          versione: number
          versione_documento: number
        }
        Update: {
          accettato_il?: string
          accettazione_id?: string
          documento?: string
          documento_id?: string
          email?: string | null
          id?: string
          testo_caselle?: string[]
          user_id?: string
          versione?: number
          versione_documento?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_accettazioni_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documenti_legali"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_accettazioni_versione_fkey"
            columns: ["versione"]
            isOneToOne: false
            referencedRelation: "crm_versioni"
            referencedColumns: ["versione"]
          },
        ]
      }
      crm_impostazioni: {
        Row: {
          giorni_cancellazione_account: number
          giorni_preavviso: number
          id: boolean
          updated_at: string
        }
        Insert: {
          giorni_cancellazione_account?: number
          giorni_preavviso?: number
          id?: boolean
          updated_at?: string
        }
        Update: {
          giorni_cancellazione_account?: number
          giorni_preavviso?: number
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      crm_lead: {
        Row: {
          arrivato_il: string
          cliente_id: string
          created_at: string
          email: string | null
          fonte: string
          id: string
          nome: string
          offerta_id: string | null
          stato: string
          telefono: string | null
          updated_at: string
          valore: number | null
        }
        Insert: {
          arrivato_il?: string
          cliente_id: string
          created_at?: string
          email?: string | null
          fonte: string
          id?: string
          nome: string
          offerta_id?: string | null
          stato?: string
          telefono?: string | null
          updated_at?: string
          valore?: number | null
        }
        Update: {
          arrivato_il?: string
          cliente_id?: string
          created_at?: string
          email?: string | null
          fonte?: string
          id?: string
          nome?: string
          offerta_id?: string | null
          stato?: string
          telefono?: string | null
          updated_at?: string
          valore?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_offerta_id_fkey"
            columns: ["offerta_id"]
            isOneToOne: false
            referencedRelation: "offerta"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_versioni: {
        Row: {
          accordo_id: string
          casella_1: string
          casella_2: string
          casella_3: string
          efficace_dal: string
          informativa_id: string
          pubblicata_il: string
          sintesi_modifiche: string | null
          termini_id: string
          versione: number
        }
        Insert: {
          accordo_id: string
          casella_1: string
          casella_2: string
          casella_3: string
          efficace_dal: string
          informativa_id: string
          pubblicata_il?: string
          sintesi_modifiche?: string | null
          termini_id: string
          versione: number
        }
        Update: {
          accordo_id?: string
          casella_1?: string
          casella_2?: string
          casella_3?: string
          efficace_dal?: string
          informativa_id?: string
          pubblicata_il?: string
          sintesi_modifiche?: string | null
          termini_id?: string
          versione?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_versioni_accordo_id_fkey"
            columns: ["accordo_id"]
            isOneToOne: false
            referencedRelation: "documenti_legali"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_versioni_informativa_id_fkey"
            columns: ["informativa_id"]
            isOneToOne: false
            referencedRelation: "documenti_legali"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_versioni_termini_id_fkey"
            columns: ["termini_id"]
            isOneToOne: false
            referencedRelation: "documenti_legali"
            referencedColumns: ["id"]
          },
        ]
      }
      data_onboarding: {
        Row: {
          abbonamenti: Json | null
          acquirente_utente: string | null
          anti_cliente: string | null
          attivita_breve: string | null
          attivita_pesanti: Json | null
          avatar_ipotesi: string | null
          benvenuto_il: string | null
          blocco_partenza: Json | null
          blocco_partenza_testo: string | null
          camera_agio: number | null
          canali_acquisizione: Json | null
          capacita: string | null
          chiarimenti_fatti: boolean
          ciclo_vendita: string | null
          cliente_migliore: string | null
          clienti: string | null
          clienti_da_social: number | null
          collo_bottiglia: string | null
          come_conosciuto: string | null
          competenza_obiettivo: string | null
          consegna: string | null
          contenuti_migliori: string | null
          conversione: number | null
          created_at: string
          da_evitare: string | null
          decisore: string | null
          diagnosi_cliente: string | null
          disponibilita_call: Json | null
          dispositivo: string | null
          domande_ricevute: string | null
          esperienze_prova: string | null
          fatturato_fascia: string | null
          follower: number | null
          frequenza: number | null
          ia_uso: string | null
          id: string
          inviato_il: string | null
          lettura_errore: string | null
          link_profili: Json | null
          margine: number | null
          materiali_testo: string | null
          mercato: string | null
          messaggi_tipici: string | null
          messaggio_wesley: string | null
          nome: string | null
          nome_attivita: string | null
          non_delegabile: string | null
          obiettivo_6_mesi: string | null
          obiezioni: string | null
          offerta_attuale: string | null
          offerta_secondaria: string | null
          ordini_mese: number | null
          ore_per_attivita: Json | null
          ore_percorso: string | null
          ore_social: string | null
          parole: Json | null
          paure: string | null
          perche_ora: string | null
          perche_wesley: string | null
          presentazione: string | null
          priorita_crescita: string | null
          processo_vendita: string | null
          processo_vendita_canali: Json | null
          prove: Json | null
          prove_testo: string | null
          riepilogo: string | null
          riepilogo_correzione: string | null
          riferimenti: string | null
          ritorno: string | null
          schermata: string | null
          sezione_indice: number | null
          social: string | null
          spesa_media: number | null
          stato: string
          tentativi_passati: string | null
          tipo: string | null
          tipo_principale: string | null
          updated_at: string
          views_medie: number | null
          vincoli_camera: string | null
        }
        Insert: {
          abbonamenti?: Json | null
          acquirente_utente?: string | null
          anti_cliente?: string | null
          attivita_breve?: string | null
          attivita_pesanti?: Json | null
          avatar_ipotesi?: string | null
          benvenuto_il?: string | null
          blocco_partenza?: Json | null
          blocco_partenza_testo?: string | null
          camera_agio?: number | null
          canali_acquisizione?: Json | null
          capacita?: string | null
          chiarimenti_fatti?: boolean
          ciclo_vendita?: string | null
          cliente_migliore?: string | null
          clienti?: string | null
          clienti_da_social?: number | null
          collo_bottiglia?: string | null
          come_conosciuto?: string | null
          competenza_obiettivo?: string | null
          consegna?: string | null
          contenuti_migliori?: string | null
          conversione?: number | null
          created_at?: string
          da_evitare?: string | null
          decisore?: string | null
          diagnosi_cliente?: string | null
          disponibilita_call?: Json | null
          dispositivo?: string | null
          domande_ricevute?: string | null
          esperienze_prova?: string | null
          fatturato_fascia?: string | null
          follower?: number | null
          frequenza?: number | null
          ia_uso?: string | null
          id: string
          inviato_il?: string | null
          lettura_errore?: string | null
          link_profili?: Json | null
          margine?: number | null
          materiali_testo?: string | null
          mercato?: string | null
          messaggi_tipici?: string | null
          messaggio_wesley?: string | null
          nome?: string | null
          nome_attivita?: string | null
          non_delegabile?: string | null
          obiettivo_6_mesi?: string | null
          obiezioni?: string | null
          offerta_attuale?: string | null
          offerta_secondaria?: string | null
          ordini_mese?: number | null
          ore_per_attivita?: Json | null
          ore_percorso?: string | null
          ore_social?: string | null
          parole?: Json | null
          paure?: string | null
          perche_ora?: string | null
          perche_wesley?: string | null
          presentazione?: string | null
          priorita_crescita?: string | null
          processo_vendita?: string | null
          processo_vendita_canali?: Json | null
          prove?: Json | null
          prove_testo?: string | null
          riepilogo?: string | null
          riepilogo_correzione?: string | null
          riferimenti?: string | null
          ritorno?: string | null
          schermata?: string | null
          sezione_indice?: number | null
          social?: string | null
          spesa_media?: number | null
          stato?: string
          tentativi_passati?: string | null
          tipo?: string | null
          tipo_principale?: string | null
          updated_at?: string
          views_medie?: number | null
          vincoli_camera?: string | null
        }
        Update: {
          abbonamenti?: Json | null
          acquirente_utente?: string | null
          anti_cliente?: string | null
          attivita_breve?: string | null
          attivita_pesanti?: Json | null
          avatar_ipotesi?: string | null
          benvenuto_il?: string | null
          blocco_partenza?: Json | null
          blocco_partenza_testo?: string | null
          camera_agio?: number | null
          canali_acquisizione?: Json | null
          capacita?: string | null
          chiarimenti_fatti?: boolean
          ciclo_vendita?: string | null
          cliente_migliore?: string | null
          clienti?: string | null
          clienti_da_social?: number | null
          collo_bottiglia?: string | null
          come_conosciuto?: string | null
          competenza_obiettivo?: string | null
          consegna?: string | null
          contenuti_migliori?: string | null
          conversione?: number | null
          created_at?: string
          da_evitare?: string | null
          decisore?: string | null
          diagnosi_cliente?: string | null
          disponibilita_call?: Json | null
          dispositivo?: string | null
          domande_ricevute?: string | null
          esperienze_prova?: string | null
          fatturato_fascia?: string | null
          follower?: number | null
          frequenza?: number | null
          ia_uso?: string | null
          id?: string
          inviato_il?: string | null
          lettura_errore?: string | null
          link_profili?: Json | null
          margine?: number | null
          materiali_testo?: string | null
          mercato?: string | null
          messaggi_tipici?: string | null
          messaggio_wesley?: string | null
          nome?: string | null
          nome_attivita?: string | null
          non_delegabile?: string | null
          obiettivo_6_mesi?: string | null
          obiezioni?: string | null
          offerta_attuale?: string | null
          offerta_secondaria?: string | null
          ordini_mese?: number | null
          ore_per_attivita?: Json | null
          ore_percorso?: string | null
          ore_social?: string | null
          parole?: Json | null
          paure?: string | null
          perche_ora?: string | null
          perche_wesley?: string | null
          presentazione?: string | null
          priorita_crescita?: string | null
          processo_vendita?: string | null
          processo_vendita_canali?: Json | null
          prove?: Json | null
          prove_testo?: string | null
          riepilogo?: string | null
          riepilogo_correzione?: string | null
          riferimenti?: string | null
          ritorno?: string | null
          schermata?: string | null
          sezione_indice?: number | null
          social?: string | null
          spesa_media?: number | null
          stato?: string
          tentativi_passati?: string | null
          tipo?: string | null
          tipo_principale?: string | null
          updated_at?: string
          views_medie?: number | null
          vincoli_camera?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "data_onboarding_id_fkey1"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_onboarding_id_fkey1"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      data_onboarding_v2_old: {
        Row: {
          abbonamenti: Json | null
          anti_cliente: string | null
          attivita_odiata: string | null
          auto_diagnosi: string | null
          business_descrizione: string | null
          cliente_migliore: string | null
          comfort_camera: string | null
          competenza_desiderata: string | null
          contenuti_top: string | null
          cosa_evitare: string | null
          created_at: string
          disponibilita: string | null
          dispositivo: string | null
          dove_si_blocca: string | null
          fatturato_mensile: string | null
          follower_e_views: string | null
          id: string
          inviato_il: string | null
          messaggi_tipici: string | null
          obiettivo_6_mesi: string | null
          offerta_attuale: string | null
          ore_admin: number | null
          ore_clienti: number | null
          ore_dm: number | null
          ore_editing: number | null
          ore_idee: number | null
          ore_pubblicazione: number | null
          ore_riprese: number | null
          ore_scrittura: number | null
          perche_adesso: string | null
          profili_social: Json | null
          provenienza_clienti: Json | null
          riferimenti: string | null
          schermata: string | null
          sezione_indice: number | null
          stato: string
          strumenti_ia: string | null
          tentativi_passati: string | null
          updated_at: string
          vendita_processo: string | null
        }
        Insert: {
          abbonamenti?: Json | null
          anti_cliente?: string | null
          attivita_odiata?: string | null
          auto_diagnosi?: string | null
          business_descrizione?: string | null
          cliente_migliore?: string | null
          comfort_camera?: string | null
          competenza_desiderata?: string | null
          contenuti_top?: string | null
          cosa_evitare?: string | null
          created_at?: string
          disponibilita?: string | null
          dispositivo?: string | null
          dove_si_blocca?: string | null
          fatturato_mensile?: string | null
          follower_e_views?: string | null
          id: string
          inviato_il?: string | null
          messaggi_tipici?: string | null
          obiettivo_6_mesi?: string | null
          offerta_attuale?: string | null
          ore_admin?: number | null
          ore_clienti?: number | null
          ore_dm?: number | null
          ore_editing?: number | null
          ore_idee?: number | null
          ore_pubblicazione?: number | null
          ore_riprese?: number | null
          ore_scrittura?: number | null
          perche_adesso?: string | null
          profili_social?: Json | null
          provenienza_clienti?: Json | null
          riferimenti?: string | null
          schermata?: string | null
          sezione_indice?: number | null
          stato?: string
          strumenti_ia?: string | null
          tentativi_passati?: string | null
          updated_at?: string
          vendita_processo?: string | null
        }
        Update: {
          abbonamenti?: Json | null
          anti_cliente?: string | null
          attivita_odiata?: string | null
          auto_diagnosi?: string | null
          business_descrizione?: string | null
          cliente_migliore?: string | null
          comfort_camera?: string | null
          competenza_desiderata?: string | null
          contenuti_top?: string | null
          cosa_evitare?: string | null
          created_at?: string
          disponibilita?: string | null
          dispositivo?: string | null
          dove_si_blocca?: string | null
          fatturato_mensile?: string | null
          follower_e_views?: string | null
          id?: string
          inviato_il?: string | null
          messaggi_tipici?: string | null
          obiettivo_6_mesi?: string | null
          offerta_attuale?: string | null
          ore_admin?: number | null
          ore_clienti?: number | null
          ore_dm?: number | null
          ore_editing?: number | null
          ore_idee?: number | null
          ore_pubblicazione?: number | null
          ore_riprese?: number | null
          ore_scrittura?: number | null
          perche_adesso?: string | null
          profili_social?: Json | null
          provenienza_clienti?: Json | null
          riferimenti?: string | null
          schermata?: string | null
          sezione_indice?: number | null
          stato?: string
          strumenti_ia?: string | null
          tentativi_passati?: string | null
          updated_at?: string
          vendita_processo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "data_onboarding_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_onboarding_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      documenti_legali: {
        Row: {
          bozza: boolean
          documento: string
          id: string
          pubblicato_il: string
          testo: string
          titolo: string
          versione: number
        }
        Insert: {
          bozza?: boolean
          documento: string
          id?: string
          pubblicato_il?: string
          testo: string
          titolo: string
          versione: number
        }
        Update: {
          bozza?: boolean
          documento?: string
          id?: string
          pubblicato_il?: string
          testo?: string
          titolo?: string
          versione?: number
        }
        Relationships: []
      }
      error_log: {
        Row: {
          context: Json | null
          created_at: string
          gestito_da: string | null
          gestito_il: string | null
          id: number
          message: string
          scope: string
        }
        Insert: {
          context?: Json | null
          created_at?: string
          gestito_da?: string | null
          gestito_il?: string | null
          id?: never
          message: string
          scope: string
        }
        Update: {
          context?: Json | null
          created_at?: string
          gestito_da?: string | null
          gestito_il?: string | null
          id?: never
          message?: string
          scope?: string
        }
        Relationships: []
      }
      f24: {
        Row: {
          created_at: string
          descrizione: string | null
          id: string
          importo: number | null
          pagato: boolean
          pagato_il: string | null
          pdf_path: string
          scadenza: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          descrizione?: string | null
          id?: string
          importo?: number | null
          pagato?: boolean
          pagato_il?: string | null
          pdf_path: string
          scadenza?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          descrizione?: string | null
          id?: string
          importo?: number | null
          pagato?: boolean
          pagato_il?: string | null
          pdf_path?: string
          scadenza?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      fathom_webhook_log: {
        Row: {
          emails: string[] | null
          id: number
          matched_email: string | null
          payload: Json | null
          received_at: string
        }
        Insert: {
          emails?: string[] | null
          id?: never
          matched_email?: string | null
          payload?: Json | null
          received_at?: string
        }
        Update: {
          emails?: string[] | null
          id?: never
          matched_email?: string | null
          payload?: Json | null
          received_at?: string
        }
        Relationships: []
      }
      fatture: {
        Row: {
          cliente_id: string
          created_at: string
          descrizione: string | null
          emessa_il: string
          id: string
          importo: number
          note: string | null
          pagata: boolean
          pagata_il: string | null
          pdf_path: string | null
          prossimo_pagamento: string | null
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          descrizione?: string | null
          emessa_il?: string
          id?: string
          importo?: number
          note?: string | null
          pagata?: boolean
          pagata_il?: string | null
          pdf_path?: string | null
          prossimo_pagamento?: string | null
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          descrizione?: string | null
          emessa_il?: string
          id?: string
          importo?: number
          note?: string | null
          pagata?: boolean
          pagata_il?: string | null
          pdf_path?: string | null
          prossimo_pagamento?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fatture_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fatture_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      files_onboarding: {
        Row: {
          created_at: string
          dimensione: number
          id: string
          nome: string
          onboarding_id: string
          storage_path: string
        }
        Insert: {
          created_at?: string
          dimensione: number
          id?: string
          nome: string
          onboarding_id: string
          storage_path: string
        }
        Update: {
          created_at?: string
          dimensione?: number
          id?: string
          nome?: string
          onboarding_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "files_onboarding_onboarding_id_fkey1"
            columns: ["onboarding_id"]
            isOneToOne: false
            referencedRelation: "data_onboarding"
            referencedColumns: ["id"]
          },
        ]
      }
      files_onboarding_v2_old: {
        Row: {
          created_at: string
          dimensione: number
          id: string
          nome: string
          onboarding_id: string
          storage_path: string
        }
        Insert: {
          created_at?: string
          dimensione: number
          id?: string
          nome: string
          onboarding_id: string
          storage_path: string
        }
        Update: {
          created_at?: string
          dimensione?: number
          id?: string
          nome?: string
          onboarding_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "files_onboarding_onboarding_id_fkey"
            columns: ["onboarding_id"]
            isOneToOne: false
            referencedRelation: "data_onboarding_v2_old"
            referencedColumns: ["id"]
          },
        ]
      }
      follower_rilevazioni: {
        Row: {
          cliente_id: string
          created_at: string
          follower: number
          id: string
          origine: string
          piattaforma: string
          post_totali: number | null
          profilo: string | null
          rilevata_il: string
          seguiti: number | null
        }
        Insert: {
          cliente_id: string
          created_at?: string
          follower: number
          id?: string
          origine?: string
          piattaforma?: string
          post_totali?: number | null
          profilo?: string | null
          rilevata_il?: string
          seguiti?: number | null
        }
        Update: {
          cliente_id?: string
          created_at?: string
          follower?: number
          id?: string
          origine?: string
          piattaforma?: string
          post_totali?: number | null
          profilo?: string | null
          rilevata_il?: string
          seguiti?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "follower_rilevazioni_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follower_rilevazioni_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_board: {
        Row: {
          call_n: number
          cliente_id: string
          created_at: string
          id: string
          notion_db_id: string
          synced_at: string
          updated_at: string
        }
        Insert: {
          call_n: number
          cliente_id: string
          created_at?: string
          id?: string
          notion_db_id: string
          synced_at?: string
          updated_at?: string
        }
        Update: {
          call_n?: number
          cliente_id?: string
          created_at?: string
          id?: string
          notion_db_id?: string
          synced_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_board_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_board_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_compiti: {
        Row: {
          assegnato_a: string
          board_id: string
          created_at: string
          id: string
          link_utile: string | null
          notion_page_id: string
          ordine: number
          scadenza: string | null
          stato: string
          titolo: string
          updated_at: string
        }
        Insert: {
          assegnato_a?: string
          board_id: string
          created_at?: string
          id?: string
          link_utile?: string | null
          notion_page_id: string
          ordine?: number
          scadenza?: string | null
          stato?: string
          titolo: string
          updated_at?: string
        }
        Update: {
          assegnato_a?: string
          board_id?: string
          created_at?: string
          id?: string
          link_utile?: string | null
          notion_page_id?: string
          ordine?: number
          scadenza?: string | null
          stato?: string
          titolo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_compiti_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "hub_board"
            referencedColumns: ["id"]
          },
        ]
      }
      idee: {
        Row: {
          cliente_id: string
          contenuto_id: string | null
          created_at: string
          hook: string | null
          id: string
          messaggio_id: string | null
          origine: string
          riferimenti: string[]
          script: string | null
          sessione_id: string | null
          stato: string
          tipologia: string | null
          titolo: string
          updated_at: string
          versione_di: string | null
        }
        Insert: {
          cliente_id: string
          contenuto_id?: string | null
          created_at?: string
          hook?: string | null
          id?: string
          messaggio_id?: string | null
          origine?: string
          riferimenti?: string[]
          script?: string | null
          sessione_id?: string | null
          stato?: string
          tipologia?: string | null
          titolo: string
          updated_at?: string
          versione_di?: string | null
        }
        Update: {
          cliente_id?: string
          contenuto_id?: string | null
          created_at?: string
          hook?: string | null
          id?: string
          messaggio_id?: string | null
          origine?: string
          riferimenti?: string[]
          script?: string | null
          sessione_id?: string | null
          stato?: string
          tipologia?: string | null
          titolo?: string
          updated_at?: string
          versione_di?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "idee_versione_di_fkey"
            columns: ["versione_di"]
            isOneToOne: false
            referencedRelation: "idee"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idee_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idee_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idee_contenuto_id_fkey"
            columns: ["contenuto_id"]
            isOneToOne: false
            referencedRelation: "contenuti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idee_messaggio_id_fkey"
            columns: ["messaggio_id"]
            isOneToOne: false
            referencedRelation: "idee_messaggi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idee_sessione_id_fkey"
            columns: ["sessione_id"]
            isOneToOne: false
            referencedRelation: "idee_sessioni"
            referencedColumns: ["id"]
          },
        ]
      }
      metodo_documenti: {
        Row: {
          cliente_id: string
          created_at: string
          dimensione: number
          errore: string | null
          id: string
          nome: string
          pezzi_trovati: number
          stato: string
          storage_path: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          dimensione: number
          errore?: string | null
          id?: string
          nome: string
          pezzi_trovati?: number
          stato?: string
          storage_path: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          dimensione?: number
          errore?: string | null
          id?: string
          nome?: string
          pezzi_trovati?: number
          stato?: string
          storage_path?: string
          updated_at?: string
        }
        Relationships: []
      }
      metodo_messaggi: {
        Row: {
          cliente_id: string
          contenuto: string
          created_at: string
          errore: string | null
          id: string
          modello: string | null
          ruolo: string
          stato: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          ruolo: string
          stato?: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          ruolo?: string
          stato?: string
          updated_at?: string
        }
        Relationships: []
      }
      metodo_pezzi: {
        Row: {
          cliente_id: string
          created_at: string
          documento_id: string | null
          id: string
          origine: string
          testo: string
          tipo: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          documento_id?: string | null
          id?: string
          origine?: string
          testo: string
          tipo: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          documento_id?: string | null
          id?: string
          origine?: string
          testo?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      idee_messaggi: {
        Row: {
          contenuto: string
          created_at: string
          errore: string | null
          id: string
          idea_id: string | null
          modello: string | null
          ruolo: string
          sessione_id: string
          stato: string
          stile_id: string | null
          updated_at: string
        }
        Insert: {
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          idea_id?: string | null
          modello?: string | null
          ruolo: string
          sessione_id: string
          stato?: string
          stile_id?: string | null
          updated_at?: string
        }
        Update: {
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          idea_id?: string | null
          modello?: string | null
          ruolo?: string
          sessione_id?: string
          stato?: string
          stile_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "idee_messaggi_sessione_id_fkey"
            columns: ["sessione_id"]
            isOneToOne: false
            referencedRelation: "idee_sessioni"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idee_messaggi_stile_id_fkey"
            columns: ["stile_id"]
            isOneToOne: false
            referencedRelation: "stili"
            referencedColumns: ["id"]
          },
        ]
      }
      idee_sessioni: {
        Row: {
          cliente_id: string
          created_at: string
          id: string
          stato: string
          titolo: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          id?: string
          stato?: string
          titolo: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          id?: string
          stato?: string
          titolo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "idee_sessioni_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idee_sessioni_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      impostazioni_app: {
        Row: {
          created_at: string
          fathom_webhook_id: string | null
          fathom_webhook_registrato_il: string | null
          id: boolean
          sito_aggiornato_il: string | null
          sito_url: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          fathom_webhook_id?: string | null
          fathom_webhook_registrato_il?: string | null
          id?: boolean
          sito_aggiornato_il?: string | null
          sito_url?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          fathom_webhook_id?: string | null
          fathom_webhook_registrato_il?: string | null
          id?: boolean
          sito_aggiornato_il?: string | null
          sito_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      laboratorio_logica: {
        Row: {
          basata_su: number
          cliente_id: string
          created_at: string
          testo: string
          updated_at: string
        }
        Insert: {
          basata_su: number
          cliente_id: string
          created_at?: string
          testo: string
          updated_at?: string
        }
        Update: {
          basata_su?: number
          cliente_id?: string
          created_at?: string
          testo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "laboratorio_logica_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laboratorio_logica_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      laboratorio_video: {
        Row: {
          analisi: Json | null
          cliente_id: string
          created_at: string
          curva: Json
          durata_s: number
          errore: string | null
          esito: string
          fogli: string[]
          id: string
          piattaforma: string
          stato: string
          titolo: string
          trascrizione: Json | null
          updated_at: string
          visualizzazioni: number | null
        }
        Insert: {
          analisi?: Json | null
          cliente_id: string
          created_at?: string
          curva: Json
          durata_s: number
          errore?: string | null
          esito: string
          fogli?: string[]
          id?: string
          piattaforma?: string
          stato?: string
          titolo: string
          trascrizione?: Json | null
          updated_at?: string
          visualizzazioni?: number | null
        }
        Update: {
          analisi?: Json | null
          cliente_id?: string
          created_at?: string
          curva?: Json
          durata_s?: number
          errore?: string | null
          esito?: string
          fogli?: string[]
          id?: string
          piattaforma?: string
          stato?: string
          titolo?: string
          trascrizione?: Json | null
          updated_at?: string
          visualizzazioni?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "laboratorio_video_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laboratorio_video_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      lead: {
        Row: {
          cliente_id: string | null
          contatto: string | null
          created_at: string
          fonte: string | null
          id: string
          nome: string
          note: string | null
          prossima_azione: string | null
          prossima_azione_il: string | null
          stage: string
          updated_at: string
          valore: number
        }
        Insert: {
          cliente_id?: string | null
          contatto?: string | null
          created_at?: string
          fonte?: string | null
          id?: string
          nome: string
          note?: string | null
          prossima_azione?: string | null
          prossima_azione_il?: string | null
          stage?: string
          updated_at?: string
          valore?: number
        }
        Update: {
          cliente_id?: string | null
          contatto?: string | null
          created_at?: string
          fonte?: string | null
          id?: string
          nome?: string
          note?: string | null
          prossima_azione?: string | null
          prossima_azione_il?: string | null
          stage?: string
          updated_at?: string
          valore?: number
        }
        Relationships: [
          {
            foreignKeyName: "lead_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      lezioni: {
        Row: {
          attiva: boolean
          corso: string | null
          created_at: string
          descrizione: string | null
          id: string
          key: string
          keywords: string[]
          ordine: number | null
          titolo: string
          updated_at: string
          url: string | null
          vista_la_prima_volta: string
        }
        Insert: {
          attiva?: boolean
          corso?: string | null
          created_at?: string
          descrizione?: string | null
          id?: string
          key: string
          keywords?: string[]
          ordine?: number | null
          titolo: string
          updated_at?: string
          url?: string | null
          vista_la_prima_volta?: string
        }
        Update: {
          attiva?: boolean
          corso?: string | null
          created_at?: string
          descrizione?: string | null
          id?: string
          key?: string
          keywords?: string[]
          ordine?: number | null
          titolo?: string
          updated_at?: string
          url?: string | null
          vista_la_prima_volta?: string
        }
        Relationships: []
      }
      lezioni_argomenti: {
        Row: {
          argomento_id: string
          created_at: string
          durata_min: number | null
          id: string
          inizio_sec: number | null
          lezione_id: string
          origine: string
          profondita: string
          riassunto: string
          updated_at: string
        }
        Insert: {
          argomento_id: string
          created_at?: string
          durata_min?: number | null
          id?: string
          inizio_sec?: number | null
          lezione_id: string
          origine?: string
          profondita: string
          riassunto: string
          updated_at?: string
        }
        Update: {
          argomento_id?: string
          created_at?: string
          durata_min?: number | null
          id?: string
          inizio_sec?: number | null
          lezione_id?: string
          origine?: string
          profondita?: string
          riassunto?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lezioni_argomenti_argomento_id_fkey"
            columns: ["argomento_id"]
            isOneToOne: false
            referencedRelation: "argomenti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lezioni_argomenti_lezione_id_fkey"
            columns: ["lezione_id"]
            isOneToOne: false
            referencedRelation: "lezioni"
            referencedColumns: ["id"]
          },
        ]
      }
      lezioni_indice: {
        Row: {
          errore: string | null
          fonte_hash: string
          indicizzata_il: string
          lezione_id: string
          stato: string
          updated_at: string
        }
        Insert: {
          errore?: string | null
          fonte_hash: string
          indicizzata_il?: string
          lezione_id: string
          stato: string
          updated_at?: string
        }
        Update: {
          errore?: string | null
          fonte_hash?: string
          indicizzata_il?: string
          lezione_id?: string
          stato?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lezioni_indice_lezione_id_fkey"
            columns: ["lezione_id"]
            isOneToOne: true
            referencedRelation: "lezioni"
            referencedColumns: ["id"]
          },
        ]
      }
      los_documenti: {
        Row: {
          created_at: string
          creato_da: string | null
          id: string
          slug: string
          testo: string
          tipo: string
          titolo: string
          updated_at: string
          versione: number
        }
        Insert: {
          created_at?: string
          creato_da?: string | null
          id?: string
          slug: string
          testo: string
          tipo: string
          titolo: string
          updated_at?: string
          versione: number
        }
        Update: {
          created_at?: string
          creato_da?: string | null
          id?: string
          slug?: string
          testo?: string
          tipo?: string
          titolo?: string
          updated_at?: string
          versione?: number
        }
        Relationships: []
      }
      los_piani: {
        Row: {
          cliente_id: string
          created_at: string
          documenti: Json
          errore: string | null
          id: string
          ingresso: Json
          modello: string | null
          piano: Json | null
          progetto: string
          stato: string
          stile: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          documenti?: Json
          errore?: string | null
          id?: string
          ingresso: Json
          modello?: string | null
          piano?: Json | null
          progetto: string
          stato?: string
          stile: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          documenti?: Json
          errore?: string | null
          id?: string
          ingresso?: Json
          modello?: string | null
          piano?: Json | null
          progetto?: string
          stato?: string
          stile?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "los_piani_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "los_piani_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      los_stili: {
        Row: {
          aspetto: Json
          cliente_id: string | null
          anteprima: string | null
          categoria: string
          copertina: string | null
          documento: string | null
          motore: string
          origine: Json | null
          created_at: string
          descrizione: string
          durata: string | null
          formato: string
          nome: string
          ordine: number
          richiesta: string
          serve: string[]
          slug: string
          stato: string
          updated_at: string
          video: string | null
        }
        Insert: {
          aspetto?: Json
          cliente_id?: string | null
          anteprima?: string | null
          categoria?: string
          copertina?: string | null
          documento?: string | null
          motore?: string
          origine?: Json | null
          created_at?: string
          descrizione: string
          durata?: string | null
          formato?: string
          nome: string
          ordine?: number
          richiesta: string
          serve?: string[]
          slug: string
          stato?: string
          updated_at?: string
          video?: string | null
        }
        Update: {
          aspetto?: Json
          cliente_id?: string | null
          anteprima?: string | null
          categoria?: string
          copertina?: string | null
          documento?: string | null
          motore?: string
          origine?: Json | null
          created_at?: string
          descrizione?: string
          durata?: string | null
          formato?: string
          nome?: string
          ordine?: number
          richiesta?: string
          serve?: string[]
          slug?: string
          stato?: string
          updated_at?: string
          video?: string | null
        }
        Relationships: []
      }
      los_uso: {
        Row: {
          azione: string
          cliente_id: string
          created_at: string
          dettaglio: string | null
          id: string
          ok: boolean
        }
        Insert: {
          azione: string
          cliente_id: string
          created_at?: string
          dettaglio?: string | null
          id?: string
          ok: boolean
        }
        Update: {
          azione?: string
          cliente_id?: string
          created_at?: string
          dettaglio?: string | null
          id?: string
          ok?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "los_uso_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "los_uso_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      mappa_idee: {
        Row: {
          cliente_id: string
          contenuto: Json
          created_at: string
          errore: string | null
          id: string
          modello: string | null
          richiesta: string | null
          stato: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          contenuto?: Json
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          richiesta?: string | null
          stato?: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          contenuto?: Json
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          richiesta?: string | null
          stato?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mappa_idee_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mappa_idee_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      offerta: {
        Row: {
          ancora: string | null
          avatar_id: string | null
          avatar_letto_il: string | null
          bonus: string[]
          brand: string | null
          breve_fatta_il: string | null
          buchi_credibilita: string[]
          cliente_id: string
          clienti_attuali: string | null
          completa_fatta_il: string | null
          completato_il: string | null
          created_at: string
          da_confermare: string[]
          erogazione: string | null
          fermo: Json | null
          fermo_il: string | null
          frase: string | null
          frase_il: string | null
          frase_origine: string | null
          frase_presentazione: string | null
          garanzia: string | null
          id: string
          incluso: string[]
          lettura: string | null
          modello: string | null
          modello_prezzo_attuale: string | null
          nome: string | null
          nomi_alternativi: string[]
          non_incluso: string[]
          nuova_dal: string | null
          obiezioni_risposte: string[]
          ostacoli_soluzioni: string[]
          passo: number | null
          per_chi: string | null
          permanenza_uscita: string | null
          piano_validazione: string | null
          posizionamento: string | null
          prezzo: string | null
          prezzo_precedente: string | null
          prove: string[]
          ragionamento_prezzo: string | null
          riferimenti_mercato: string[]
          rischio: string | null
          scala_cuore: string | null
          scala_entrata: string | null
          scala_gratis: string | null
          scala_vetta: string | null
          scarsita_urgenza: string | null
          scheda: Json
          snapshot: string | null
          stack: string[]
          stato: string
          stato_partenza: string | null
          strada: string | null
          tipo: string | null
          tipo_vendita: string | null
          trasformazione: string | null
          unita: string | null
          updated_at: string
          valore_risultato: string | null
        }
        Insert: {
          ancora?: string | null
          avatar_id?: string | null
          avatar_letto_il?: string | null
          bonus?: string[]
          brand?: string | null
          breve_fatta_il?: string | null
          buchi_credibilita?: string[]
          cliente_id: string
          clienti_attuali?: string | null
          completa_fatta_il?: string | null
          completato_il?: string | null
          created_at?: string
          da_confermare?: string[]
          erogazione?: string | null
          fermo?: Json | null
          fermo_il?: string | null
          frase?: string | null
          frase_il?: string | null
          frase_origine?: string | null
          frase_presentazione?: string | null
          garanzia?: string | null
          id?: string
          incluso?: string[]
          lettura?: string | null
          modello?: string | null
          modello_prezzo_attuale?: string | null
          nome?: string | null
          nomi_alternativi?: string[]
          non_incluso?: string[]
          nuova_dal?: string | null
          obiezioni_risposte?: string[]
          ostacoli_soluzioni?: string[]
          passo?: number | null
          per_chi?: string | null
          permanenza_uscita?: string | null
          piano_validazione?: string | null
          posizionamento?: string | null
          prezzo?: string | null
          prezzo_precedente?: string | null
          prove?: string[]
          ragionamento_prezzo?: string | null
          riferimenti_mercato?: string[]
          rischio?: string | null
          scala_cuore?: string | null
          scala_entrata?: string | null
          scala_gratis?: string | null
          scala_vetta?: string | null
          scarsita_urgenza?: string | null
          scheda?: Json
          snapshot?: string | null
          stack?: string[]
          stato?: string
          stato_partenza?: string | null
          strada?: string | null
          tipo?: string | null
          tipo_vendita?: string | null
          trasformazione?: string | null
          unita?: string | null
          updated_at?: string
          valore_risultato?: string | null
        }
        Update: {
          ancora?: string | null
          avatar_id?: string | null
          avatar_letto_il?: string | null
          bonus?: string[]
          brand?: string | null
          breve_fatta_il?: string | null
          buchi_credibilita?: string[]
          cliente_id?: string
          clienti_attuali?: string | null
          completa_fatta_il?: string | null
          completato_il?: string | null
          created_at?: string
          da_confermare?: string[]
          erogazione?: string | null
          fermo?: Json | null
          fermo_il?: string | null
          frase?: string | null
          frase_il?: string | null
          frase_origine?: string | null
          frase_presentazione?: string | null
          garanzia?: string | null
          id?: string
          incluso?: string[]
          lettura?: string | null
          modello?: string | null
          modello_prezzo_attuale?: string | null
          nome?: string | null
          nomi_alternativi?: string[]
          non_incluso?: string[]
          nuova_dal?: string | null
          obiezioni_risposte?: string[]
          ostacoli_soluzioni?: string[]
          passo?: number | null
          per_chi?: string | null
          permanenza_uscita?: string | null
          piano_validazione?: string | null
          posizionamento?: string | null
          prezzo?: string | null
          prezzo_precedente?: string | null
          prove?: string[]
          ragionamento_prezzo?: string | null
          riferimenti_mercato?: string[]
          rischio?: string | null
          scala_cuore?: string | null
          scala_entrata?: string | null
          scala_gratis?: string | null
          scala_vetta?: string | null
          scarsita_urgenza?: string | null
          scheda?: Json
          snapshot?: string | null
          stack?: string[]
          stato?: string
          stato_partenza?: string | null
          strada?: string | null
          tipo?: string | null
          tipo_vendita?: string | null
          trasformazione?: string | null
          unita?: string | null
          updated_at?: string
          valore_risultato?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "offerta_avatar_id_fkey"
            columns: ["avatar_id"]
            isOneToOne: false
            referencedRelation: "avatar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerta_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offerta_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      offerta_diagnosi: {
        Row: {
          created_at: string
          credibilita_erogabilita: string | null
          da_validare: string[]
          equazione_valore: string | null
          nodo_centrale: string | null
          offerta_id: string
          priorita_operativa: string | null
          quadro: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          credibilita_erogabilita?: string | null
          da_validare?: string[]
          equazione_valore?: string | null
          nodo_centrale?: string | null
          offerta_id: string
          priorita_operativa?: string | null
          quadro?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          credibilita_erogabilita?: string | null
          da_validare?: string[]
          equazione_valore?: string | null
          nodo_centrale?: string | null
          offerta_id?: string
          priorita_operativa?: string | null
          quadro?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "offerta_diagnosi_offerta_id_fkey"
            columns: ["offerta_id"]
            isOneToOne: true
            referencedRelation: "offerta"
            referencedColumns: ["id"]
          },
        ]
      }
      offerta_messaggi: {
        Row: {
          contenuto: string
          created_at: string
          errore: string | null
          id: string
          modello: string | null
          offerta_id: string
          ruolo: string
          stato: string
          updated_at: string
        }
        Insert: {
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          offerta_id: string
          ruolo: string
          stato?: string
          updated_at?: string
        }
        Update: {
          contenuto?: string
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          offerta_id?: string
          ruolo?: string
          stato?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "offerta_messaggi_offerta_id_fkey"
            columns: ["offerta_id"]
            isOneToOne: false
            referencedRelation: "offerta"
            referencedColumns: ["id"]
          },
        ]
      }
      offerte: {
        Row: {
          attiva: boolean
          created_at: string
          id: string
          modello: string
          nome: string
          prezzo: number
          updated_at: string
        }
        Insert: {
          attiva?: boolean
          created_at?: string
          id?: string
          modello: string
          nome: string
          prezzo: number
          updated_at?: string
        }
        Update: {
          attiva?: boolean
          created_at?: string
          id?: string
          modello?: string
          nome?: string
          prezzo?: number
          updated_at?: string
        }
        Relationships: []
      }
      onboarding_chiarimenti: {
        Row: {
          campo: string
          cliente_id: string
          created_at: string
          domanda: string
          id: string
          ordine: number
          risposta: string | null
          updated_at: string
        }
        Insert: {
          campo: string
          cliente_id: string
          created_at?: string
          domanda: string
          id?: string
          ordine: number
          risposta?: string | null
          updated_at?: string
        }
        Update: {
          campo?: string
          cliente_id?: string
          created_at?: string
          domanda?: string
          id?: string
          ordine?: number
          risposta?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_chiarimenti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "data_onboarding"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_lettura: {
        Row: {
          chiarezza_offerta: string | null
          collo_bottiglia: string | null
          created_at: string
          criticita: string[]
          da_validare_in_call: string[]
          domande_chiarimento: Json
          fase_economica: string | null
          giro: number
          gruppo_ia: string | null
          id: string
          modello: string | null
          nodo_centrale: string | null
          note_avatar: string | null
          note_offerta: string | null
          opinioni_vs_fatti: Json
          perche_nodo_centrale: string | null
          priorita_operativa: string | null
          punti_di_forza: string[]
          snapshot: string | null
          updated_at: string
          urgenza: string | null
        }
        Insert: {
          chiarezza_offerta?: string | null
          collo_bottiglia?: string | null
          created_at?: string
          criticita?: string[]
          da_validare_in_call?: string[]
          domande_chiarimento?: Json
          fase_economica?: string | null
          giro?: number
          gruppo_ia?: string | null
          id: string
          modello?: string | null
          nodo_centrale?: string | null
          note_avatar?: string | null
          note_offerta?: string | null
          opinioni_vs_fatti?: Json
          perche_nodo_centrale?: string | null
          priorita_operativa?: string | null
          punti_di_forza?: string[]
          snapshot?: string | null
          updated_at?: string
          urgenza?: string | null
        }
        Update: {
          chiarezza_offerta?: string | null
          collo_bottiglia?: string | null
          created_at?: string
          criticita?: string[]
          da_validare_in_call?: string[]
          domande_chiarimento?: Json
          fase_economica?: string | null
          giro?: number
          gruppo_ia?: string | null
          id?: string
          modello?: string | null
          nodo_centrale?: string | null
          note_avatar?: string | null
          note_offerta?: string | null
          opinioni_vs_fatti?: Json
          perche_nodo_centrale?: string | null
          priorita_operativa?: string | null
          punti_di_forza?: string[]
          snapshot?: string | null
          updated_at?: string
          urgenza?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_lettura_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "data_onboarding"
            referencedColumns: ["id"]
          },
        ]
      }
      piano_stories: {
        Row: {
          cliente_id: string
          contenuto: Json
          created_at: string
          errore: string | null
          id: string
          modello: string | null
          nome: string | null
          richiesta: string | null
          scrittura_avviata_il: string | null
          stato: string
          strategia_decisa: Json | null
          updated_at: string
        }
        Insert: {
          cliente_id: string
          contenuto?: Json
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          nome?: string | null
          richiesta?: string | null
          scrittura_avviata_il?: string | null
          stato?: string
          strategia_decisa?: Json | null
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          contenuto?: Json
          created_at?: string
          errore?: string | null
          id?: string
          modello?: string | null
          nome?: string | null
          richiesta?: string | null
          scrittura_avviata_il?: string | null
          stato?: string
          strategia_decisa?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "piano_stories_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "piano_stories_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      posizionamento: {
        Row: {
          cliente_id: string
          contenuto: Json
          created_at: string
          errore: string | null
          id: string
          stato: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          contenuto?: Json
          created_at?: string
          errore?: string | null
          id?: string
          stato?: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          contenuto?: Json
          created_at?: string
          errore?: string | null
          id?: string
          stato?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posizionamento_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posizionamento_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      pubblicazioni: {
        Row: {
          cliente_id: string
          codice_esterno: string | null
          contenuto_id: string | null
          created_at: string
          id: string
          note: string | null
          origine: string
          piattaforme: string[]
          pubblicata_il: string | null
          sincronizzata_il: string | null
          titolo: string
          updated_at: string
          url: string | null
        }
        Insert: {
          cliente_id: string
          codice_esterno?: string | null
          contenuto_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          origine?: string
          piattaforme?: string[]
          pubblicata_il?: string | null
          sincronizzata_il?: string | null
          titolo: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          cliente_id?: string
          codice_esterno?: string | null
          contenuto_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          origine?: string
          piattaforme?: string[]
          pubblicata_il?: string | null
          sincronizzata_il?: string | null
          titolo?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pubblicazioni_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pubblicazioni_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pubblicazioni_contenuto_id_fkey"
            columns: ["contenuto_id"]
            isOneToOne: true
            referencedRelation: "contenuti"
            referencedColumns: ["id"]
          },
        ]
      }
      pubblicazioni_metriche: {
        Row: {
          commenti: number | null
          created_at: string
          creato_da: string | null
          id: string
          mi_piace: number | null
          origine: string
          piattaforma: string
          pubblicazione_id: string
          rilevata_il: string
          visualizzazioni: number | null
        }
        Insert: {
          commenti?: number | null
          created_at?: string
          creato_da?: string | null
          id?: string
          mi_piace?: number | null
          origine?: string
          piattaforma: string
          pubblicazione_id: string
          rilevata_il?: string
          visualizzazioni?: number | null
        }
        Update: {
          commenti?: number | null
          created_at?: string
          creato_da?: string | null
          id?: string
          mi_piace?: number | null
          origine?: string
          piattaforma?: string
          pubblicazione_id?: string
          rilevata_il?: string
          visualizzazioni?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pubblicazioni_metriche_creato_da_fkey"
            columns: ["creato_da"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pubblicazioni_metriche_pubblicazione_id_fkey"
            columns: ["pubblicazione_id"]
            isOneToOne: false
            referencedRelation: "pubblicazioni"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap: {
        Row: {
          avviata_il: string | null
          cliente_id: string
          created_at: string
          da_evitare: string | null
          errore: string | null
          fasi: Json
          fine: string | null
          fonte_hash: string | null
          generata_il: string | null
          inizio: string | null
          meta: string | null
          meta_onboarding: string | null
          modello: string | null
          partenza: string | null
          stato: string
          tentativi: number
          updated_at: string
        }
        Insert: {
          avviata_il?: string | null
          cliente_id: string
          created_at?: string
          da_evitare?: string | null
          errore?: string | null
          fasi?: Json
          fine?: string | null
          fonte_hash?: string | null
          generata_il?: string | null
          inizio?: string | null
          meta?: string | null
          meta_onboarding?: string | null
          modello?: string | null
          partenza?: string | null
          stato?: string
          tentativi?: number
          updated_at?: string
        }
        Update: {
          avviata_il?: string | null
          cliente_id?: string
          created_at?: string
          da_evitare?: string | null
          errore?: string | null
          fasi?: Json
          fine?: string | null
          fonte_hash?: string | null
          generata_il?: string | null
          inizio?: string | null
          meta?: string | null
          meta_onboarding?: string | null
          modello?: string | null
          partenza?: string | null
          stato?: string
          tentativi?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: true
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      skool_novita: {
        Row: {
          anteprima: string | null
          autore: string | null
          categoria: string | null
          commenti: number | null
          created_at: string
          id: string
          mi_piace: number | null
          post_id: string
          pubblicato_il: string
          titolo: string
          updated_at: string
          url: string
        }
        Insert: {
          anteprima?: string | null
          autore?: string | null
          categoria?: string | null
          commenti?: number | null
          created_at?: string
          id?: string
          mi_piace?: number | null
          post_id: string
          pubblicato_il: string
          titolo: string
          updated_at?: string
          url: string
        }
        Update: {
          anteprima?: string | null
          autore?: string | null
          categoria?: string | null
          commenti?: number | null
          created_at?: string
          id?: string
          mi_piace?: number | null
          post_id?: string
          pubblicato_il?: string
          titolo?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      skool_premi: {
        Row: {
          livello: number
          premio: string | null
          soglia: number
          titolo: string | null
          updated_at: string
        }
        Insert: {
          livello: number
          premio?: string | null
          soglia: number
          titolo?: string | null
          updated_at?: string
        }
        Update: {
          livello?: number
          premio?: string | null
          soglia?: number
          titolo?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      skool_punti: {
        Row: {
          abbinato_con: string | null
          cliente_id: string | null
          created_at: string
          email: string | null
          letto_il: string
          livello: number
          nome: string
          punti: number
          punti_livello: number | null
          punti_prossimo: number | null
          skool_user_id: string
          slug: string | null
          updated_at: string
        }
        Insert: {
          abbinato_con?: string | null
          cliente_id?: string | null
          created_at?: string
          email?: string | null
          letto_il?: string
          livello: number
          nome: string
          punti: number
          punti_livello?: number | null
          punti_prossimo?: number | null
          skool_user_id: string
          slug?: string | null
          updated_at?: string
        }
        Update: {
          abbinato_con?: string | null
          cliente_id?: string | null
          created_at?: string
          email?: string | null
          letto_il?: string
          livello?: number
          nome?: string
          punti?: number
          punti_livello?: number | null
          punti_prossimo?: number | null
          skool_user_id?: string
          slug?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skool_punti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skool_punti_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      skool_sessione: {
        Row: {
          aggiornata_il: string
          cookies: string
          id: boolean
        }
        Insert: {
          aggiornata_il?: string
          cookies: string
          id?: boolean
        }
        Update: {
          aggiornata_il?: string
          cookies?: string
          id?: boolean
        }
        Relationships: []
      }
      skool_video: {
        Row: {
          apertura: string | null
          avviato_il: string | null
          blocchi: number
          cartella_id: string | null
          cartella_titolo: string | null
          corso_id: string
          corso_nome: string
          corso_titolo: string
          created_at: string
          creato_da: string | null
          dimensione_byte: number | null
          durata_sec: number
          errore: string | null
          id: string
          modello: string | null
          nome_file: string | null
          parole_chiave: string[]
          pubblicato_il: string | null
          riassunto: string | null
          skool_page_id: string | null
          skool_url: string | null
          stato: string
          tentativi: number
          tipo_testo: string | null
          titolo: string
          trascrizione: string | null
          updated_at: string
        }
        Insert: {
          apertura?: string | null
          avviato_il?: string | null
          blocchi: number
          cartella_id?: string | null
          cartella_titolo?: string | null
          corso_id: string
          corso_nome: string
          corso_titolo: string
          created_at?: string
          creato_da?: string | null
          dimensione_byte?: number | null
          durata_sec: number
          errore?: string | null
          id?: string
          modello?: string | null
          nome_file?: string | null
          parole_chiave?: string[]
          pubblicato_il?: string | null
          riassunto?: string | null
          skool_page_id?: string | null
          skool_url?: string | null
          stato?: string
          tentativi?: number
          tipo_testo?: string | null
          titolo: string
          trascrizione?: string | null
          updated_at?: string
        }
        Update: {
          apertura?: string | null
          avviato_il?: string | null
          blocchi?: number
          cartella_id?: string | null
          cartella_titolo?: string | null
          corso_id?: string
          corso_nome?: string
          corso_titolo?: string
          created_at?: string
          creato_da?: string | null
          dimensione_byte?: number | null
          durata_sec?: number
          errore?: string | null
          id?: string
          modello?: string | null
          nome_file?: string | null
          parole_chiave?: string[]
          pubblicato_il?: string | null
          riassunto?: string | null
          skool_page_id?: string | null
          skool_url?: string | null
          stato?: string
          tentativi?: number
          tipo_testo?: string | null
          titolo?: string
          trascrizione?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skool_video_creato_da_fkey"
            columns: ["creato_da"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      skool_video_blocchi: {
        Row: {
          avviato_il: string | null
          created_at: string
          durata_sec: number
          errore: string | null
          id: string
          indice: number
          inizio_sec: number
          stato: string
          storage_path: string
          tentativi: number
          testo: string | null
          video_id: string
        }
        Insert: {
          avviato_il?: string | null
          created_at?: string
          durata_sec: number
          errore?: string | null
          id?: string
          indice: number
          inizio_sec: number
          stato?: string
          storage_path: string
          tentativi?: number
          testo?: string | null
          video_id: string
        }
        Update: {
          avviato_il?: string | null
          created_at?: string
          durata_sec?: number
          errore?: string | null
          id?: string
          indice?: number
          inizio_sec?: number
          stato?: string
          storage_path?: string
          tentativi?: number
          testo?: string | null
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "skool_video_blocchi_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "skool_video"
            referencedColumns: ["id"]
          },
        ]
      }
      skool_video_capitoli: {
        Row: {
          id: string
          inizio_sec: number
          ordine: number
          testo: string | null
          titolo: string
          video_id: string
        }
        Insert: {
          id?: string
          inizio_sec: number
          ordine: number
          testo?: string | null
          titolo: string
          video_id: string
        }
        Update: {
          id?: string
          inizio_sec?: number
          ordine?: number
          testo?: string | null
          titolo?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "skool_video_capitoli_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "skool_video"
            referencedColumns: ["id"]
          },
        ]
      }
      spese: {
        Row: {
          attiva: boolean
          created_at: string
          data: string
          descrizione: string
          id: string
          importo: number
          ricevuta_path: string | null
          tipo: string
          updated_at: string
        }
        Insert: {
          attiva?: boolean
          created_at?: string
          data?: string
          descrizione: string
          id?: string
          importo: number
          ricevuta_path?: string | null
          tipo: string
          updated_at?: string
        }
        Update: {
          attiva?: boolean
          created_at?: string
          data?: string
          descrizione?: string
          id?: string
          importo?: number
          ricevuta_path?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      stili: {
        Row: {
          cliente_id: string
          created_at: string
          descrizione: string | null
          errore: string | null
          id: string
          istruzioni: string
          modello: string | null
          note: string | null
          script_fonte: string[]
          stato: string
          titolo: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          descrizione?: string | null
          errore?: string | null
          id?: string
          istruzioni?: string
          modello?: string | null
          note?: string | null
          script_fonte?: string[]
          stato?: string
          titolo: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          descrizione?: string | null
          errore?: string | null
          id?: string
          istruzioni?: string
          modello?: string | null
          note?: string | null
          script_fonte?: string[]
          stato?: string
          titolo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stili_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stili_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      storie_calendario: {
        Row: {
          cliente_id: string
          created_at: string
          data: string
          dopo: Json
          fine: string | null
          giorno: string | null
          id: string
          note: string | null
          per: string | null
          piano_id: string | null
          reel: string | null
          stato: string
          storie: Json
          titolo: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          data: string
          dopo?: Json
          fine?: string | null
          giorno?: string | null
          id?: string
          note?: string | null
          per?: string | null
          piano_id?: string | null
          reel?: string | null
          stato?: string
          storie?: Json
          titolo: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          data?: string
          dopo?: Json
          fine?: string | null
          giorno?: string | null
          id?: string
          note?: string | null
          per?: string | null
          piano_id?: string | null
          reel?: string | null
          stato?: string
          storie?: Json
          titolo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "storie_calendario_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storie_calendario_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storie_calendario_piano_id_fkey"
            columns: ["piano_id"]
            isOneToOne: false
            referencedRelation: "piano_stories"
            referencedColumns: ["id"]
          },
        ]
      }
      storie_oggi: {
        Row: {
          calendario_id: string | null
          cliente_id: string
          created_at: string
          errore: string | null
          giorno: Json | null
          id: string
          idee: Json | null
          modello: string | null
          ruolo: string
          stato: string
          testo: string
          updated_at: string
        }
        Insert: {
          calendario_id?: string | null
          cliente_id: string
          created_at?: string
          errore?: string | null
          giorno?: Json | null
          id?: string
          idee?: Json | null
          modello?: string | null
          ruolo: string
          stato?: string
          testo?: string
          updated_at?: string
        }
        Update: {
          calendario_id?: string | null
          cliente_id?: string
          created_at?: string
          errore?: string | null
          giorno?: Json | null
          id?: string
          idee?: Json | null
          modello?: string | null
          ruolo?: string
          stato?: string
          testo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "storie_oggi_calendario_id_fkey"
            columns: ["calendario_id"]
            isOneToOne: false
            referencedRelation: "storie_calendario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storie_oggi_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storie_oggi_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_stati: {
        Row: {
          chiave: string
          dettaglio: string | null
          esito: string | null
          nuove: number
          synced_at: string | null
          totale: number
          updated_at: string
        }
        Insert: {
          chiave: string
          dettaglio?: string | null
          esito?: string | null
          nuove?: number
          synced_at?: string | null
          totale?: number
          updated_at?: string
        }
        Update: {
          chiave?: string
          dettaglio?: string | null
          esito?: string | null
          nuove?: number
          synced_at?: string | null
          totale?: number
          updated_at?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          created_at: string
          id: string
          label: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          label: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          updated_at?: string
        }
        Relationships: []
      }
      tendenze_leve: {
        Row: {
          angoli: Json
          cuore: string | null
          categoria: string
          come_usarla: string | null
          cosa_succede: string
          created_at: string
          delicata: boolean
          esempio: string | null
          fonte_nome: string | null
          fonte_url: string | null
          id: string
          nascosta: boolean
          ordine: number
          perche_se_ne_parla: string | null
          settimana: string
          titolo: string
          updated_at: string
        }
        Insert: {
          angoli?: Json
          cuore?: string | null
          categoria: string
          come_usarla?: string | null
          cosa_succede: string
          created_at?: string
          delicata?: boolean
          esempio?: string | null
          fonte_nome?: string | null
          fonte_url?: string | null
          id?: string
          nascosta?: boolean
          ordine?: number
          perche_se_ne_parla?: string | null
          settimana: string
          titolo: string
          updated_at?: string
        }
        Update: {
          angoli?: Json
          cuore?: string | null
          categoria?: string
          come_usarla?: string
          cosa_succede?: string
          created_at?: string
          delicata?: boolean
          esempio?: string | null
          fonte_nome?: string | null
          fonte_url?: string | null
          id?: string
          nascosta?: boolean
          ordine?: number
          perche_se_ne_parla?: string | null
          settimana?: string
          titolo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tendenze_leve_settimana_fkey"
            columns: ["settimana"]
            isOneToOne: false
            referencedRelation: "tendenze_settimane"
            referencedColumns: ["settimana"]
          },
        ]
      }
      tendenze_impostazioni: {
        Row: {
          giorni: number
          id: boolean
          min_like_estero: number
          min_like_italia: number
          per_parola: number
          quanti_estero: number
          quanti_italia: number
          updated_at: string
        }
        Insert: {
          giorni?: number
          id?: boolean
          min_like_estero?: number
          min_like_italia?: number
          per_parola?: number
          quanti_estero?: number
          quanti_italia?: number
          updated_at?: string
        }
        Update: {
          giorni?: number
          id?: boolean
          min_like_estero?: number
          min_like_italia?: number
          per_parola?: number
          quanti_estero?: number
          quanti_italia?: number
          updated_at?: string
        }
        Relationships: []
      }
      tendenze_mestieri: {
        Row: {
          parole_estere: string[]
          attivo: boolean
          created_at: string
          hashtag: string[]
          id: string
          nome: string
          ordine: number
          updated_at: string
        }
        Insert: {
          parole_estere?: string[]
          attivo?: boolean
          created_at?: string
          hashtag?: string[]
          id?: string
          nome: string
          ordine?: number
          updated_at?: string
        }
        Update: {
          parole_estere?: string[]
          attivo?: boolean
          created_at?: string
          hashtag?: string[]
          id?: string
          nome?: string
          ordine?: number
          updated_at?: string
        }
        Relationships: []
      }
      tendenze_settimane: {
        Row: {
          apify_runs: Json
          avvisato_il: string | null
          avviata_il: string | null
          created_at: string
          errore: string | null
          leve_stato: string
          settimana: string
          updated_at: string
          video_stato: string
        }
        Insert: {
          apify_runs?: Json
          avvisato_il?: string | null
          avviata_il?: string | null
          created_at?: string
          errore?: string | null
          leve_stato?: string
          settimana: string
          updated_at?: string
          video_stato?: string
        }
        Update: {
          apify_runs?: Json
          avvisato_il?: string | null
          avviata_il?: string | null
          created_at?: string
          errore?: string | null
          leve_stato?: string
          settimana?: string
          updated_at?: string
          video_stato?: string
        }
        Relationships: []
      }
      tendenze_video: {
        Row: {
          estero: boolean
          trascrizione: string | null
          autore: string | null
          codice: string
          come_rifarlo: string | null
          commenti: number | null
          copertina_path: string | null
          created_at: string
          creato_da: string | null
          didascalia: string | null
          errore: string | null
          gancio: string | null
          id: string
          lettura_avviata_il: string | null
          mestiere: string | null
          mi_piace: number | null
          nascosto: boolean
          ordine: number
          origine: string
          perche_funziona: string | null
          piattaforma: string
          pubblicato_il: string | null
          settimana: string
          stato: string
          tentativi: number
          updated_at: string
          url: string
          visualizzazioni: number | null
        }
        Insert: {
          estero?: boolean
          trascrizione?: string | null
          autore?: string | null
          codice: string
          come_rifarlo?: string | null
          commenti?: number | null
          copertina_path?: string | null
          created_at?: string
          creato_da?: string | null
          didascalia?: string | null
          errore?: string | null
          gancio?: string | null
          id?: string
          lettura_avviata_il?: string | null
          mestiere?: string | null
          mi_piace?: number | null
          nascosto?: boolean
          ordine?: number
          origine: string
          perche_funziona?: string | null
          piattaforma: string
          pubblicato_il?: string | null
          settimana?: string
          stato?: string
          tentativi?: number
          updated_at?: string
          url: string
          visualizzazioni?: number | null
        }
        Update: {
          estero?: boolean
          trascrizione?: string | null
          autore?: string | null
          codice?: string
          come_rifarlo?: string | null
          commenti?: number | null
          copertina_path?: string | null
          created_at?: string
          creato_da?: string | null
          didascalia?: string | null
          errore?: string | null
          gancio?: string | null
          id?: string
          lettura_avviata_il?: string | null
          mestiere?: string | null
          mi_piace?: number | null
          nascosto?: boolean
          ordine?: number
          origine?: string
          perche_funziona?: string | null
          piattaforma?: string
          pubblicato_il?: string | null
          settimana?: string
          stato?: string
          tentativi?: number
          updated_at?: string
          url?: string
          visualizzazioni?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tendenze_video_settimana_fkey"
            columns: ["settimana"]
            isOneToOne: false
            referencedRelation: "tendenze_settimane"
            referencedColumns: ["settimana"]
          },
        ]
      }
      tipologie_contenuto: {
        Row: {
          chiave: string | null
          colore: string
          created_at: string
          creato_da: string | null
          id: string
          nome: string
          ordine: number
          predefinita: boolean
          updated_at: string
        }
        Insert: {
          chiave?: string | null
          colore: string
          created_at?: string
          creato_da?: string | null
          id?: string
          nome: string
          ordine?: number
          predefinita?: boolean
          updated_at?: string
        }
        Update: {
          chiave?: string | null
          colore?: string
          created_at?: string
          creato_da?: string | null
          id?: string
          nome?: string
          ordine?: number
          predefinita?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tipologie_contenuto_creato_da_fkey"
            columns: ["creato_da"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          email: string
          id: string
          nombre: string
          rol: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          id: string
          nombre: string
          rol?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          nombre?: string
          rol?: string
          updated_at?: string
        }
        Relationships: []
      }
      voce_cliente: {
        Row: {
          cliente_id: string
          conferme: number
          created_at: string
          id: string
          messaggio_id: string | null
          origine: string
          testo: string
          tipo: string
          updated_at: string
        }
        Insert: {
          cliente_id: string
          conferme?: number
          created_at?: string
          id?: string
          messaggio_id?: string | null
          origine?: string
          testo: string
          tipo: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          conferme?: number
          created_at?: string
          id?: string
          messaggio_id?: string | null
          origine?: string
          testo?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "voce_cliente_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voce_cliente_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voce_cliente_messaggio_id_fkey"
            columns: ["messaggio_id"]
            isOneToOne: false
            referencedRelation: "idee_messaggi"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      lead_team: {
        Row: {
          cliente_id: string | null
          contatto: string | null
          created_at: string | null
          fonte: string | null
          id: string | null
          nome: string | null
          note: string | null
          prossima_azione: string | null
          prossima_azione_il: string | null
          stage: string | null
          updated_at: string | null
          valore: number | null
        }
        Insert: {
          cliente_id?: string | null
          contatto?: string | null
          created_at?: string | null
          fonte?: string | null
          id?: string | null
          nome?: string | null
          note?: string | null
          prossima_azione?: string | null
          prossima_azione_il?: string | null
          stage?: string | null
          updated_at?: string | null
          valore?: never
        }
        Update: {
          cliente_id?: string | null
          contatto?: string | null
          created_at?: string | null
          fonte?: string | null
          id?: string | null
          nome?: string | null
          note?: string | null
          prossima_azione?: string | null
          prossima_azione_il?: string | null
          stage?: string | null
          updated_at?: string | null
          valore?: never
        }
        Relationships: [
          {
            foreignKeyName: "lead_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "vista_clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      vista_clienti: {
        Row: {
          call_corrente: number | null
          created_at: string | null
          da_attivare: boolean | null
          data_fine: string | null
          data_inizio: string | null
          di_wesley_aperti: number | null
          email: string | null
          fase: string | null
          fase_economica: string | null
          fatti: number | null
          fatture_da_pagare: number | null
          fatture_prossima_scadenza: string | null
          fatture_totali: number | null
          hub_creato_il: string | null
          id: string | null
          in_corso: number | null
          instagram: string | null
          nodo_centrale: string | null
          nombre: string | null
          notion_hub_url: string | null
          prossima_call: string | null
          prossima_call_source: string | null
          stato_onboarding: string | null
          tag_labels: string[] | null
          telefono: string | null
          tiktok: string | null
          totale: number | null
        }
        Relationships: [
          {
            foreignKeyName: "clienti_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      vista_finanza_mensile: {
        Row: {
          f24: number | null
          fatturato: number | null
          incassato: number | null
          mese: string | null
          spese_fisse: number | null
          spese_variabili: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      aura_crediti_aggiungi: {
        Args: { p_crediti: number; p_nota?: string; p_user: string }
        Returns: undefined
      }
      aura_crediti_clienti: {
        Args: { p_mese?: string }
        Returns: {
          cliente_id: string
          limite: number
          usati: number
        }[]
      }
      aura_crediti_mesi: {
        Args: { p_mesi?: number; p_user: string }
        Returns: {
          limite: number
          mese: string
          usati: number
        }[]
      }
      aura_crediti_stato: {
        Args: { p_user?: string }
        Returns: {
          illimitato: boolean
          limite: number
          residui: number
          ricarica: string
          usati: number
        }[]
      }
      aura_help_allowed:
        | {
            Args: { p_max: number; p_user: string; p_window_secs: number }
            Returns: boolean
          }
        | {
            Args: {
              p_max: number
              p_scope: string
              p_user: string
              p_window_secs: number
            }
            Returns: boolean
          }
      coach_valuta: {
        Args: { p_messaggio: string; p_voto: number }
        Returns: undefined
      }
      crm_accetta: {
        Args: { p_caselle: boolean[]; p_versione: number }
        Returns: string
      }
      crm_contatti_assistenza: {
        Args: { p_cliente: string; p_motivo: string }
        Returns: {
          arrivato_il: string
          canale: string
          email: string
          nome: string
          offerta: string
          stato: string
          telefono: string
          valore: number
        }[]
      }
      crm_esporta_contatti: {
        Args: never
        Returns: {
          arrivato_il: string
          canale: string
          email: string
          nome: string
          offerta: string
          stato: string
          telefono: string
          valore: number
        }[]
      }
      crm_stato: {
        Args: never
        Returns: {
          accettata_il: string
          attivo: boolean
          versione_accettata: number
          versione_corrente: number
        }[]
      }
      laboratorio_aperto: {
        Args: { p_cliente?: string }
        Returns: boolean
      }
      los_editors_accesso: {
        Args: { p_client_id: string; p_cliente: string }
        Returns: boolean
      }
      los_editors_aperto: { Args: Record<PropertyKey, never>; Returns: boolean }
      registra_sito: { Args: { p_url: string }; Returns: undefined }
      scadenze_programmi_da_avvisare: {
        Args: { p_giorni?: number }
        Returns: {
          data_fine: string
          data_inizio: string
          email: string
          id: string
          nome: string
          programma: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
