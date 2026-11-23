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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      cert_exam_attempts: {
        Row: {
          cert_id: string
          created_at: string
          finished_at: string
          id: string
          question_ids: string[]
          score: number
          started_at: string
          user_id: string
        }
        Insert: {
          cert_id: string
          created_at?: string
          finished_at: string
          id?: string
          question_ids: string[]
          score: number
          started_at: string
          user_id?: string
        }
        Update: {
          cert_id?: string
          created_at?: string
          finished_at?: string
          id?: string
          question_ids?: string[]
          score?: number
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cert_flashcard_state: {
        Row: {
          card_id: string
          cert_id: string
          changed_at: string
          created_at: string
          due_at: string
          ease: number
          first_review_at: string
          id: string
          interval_days: number
          lapses: number
          reps: number
          updated_at: string
          user_id: string
        }
        Insert: {
          card_id: string
          cert_id: string
          changed_at?: string
          created_at?: string
          due_at: string
          ease: number
          first_review_at: string
          id?: string
          interval_days: number
          lapses?: number
          reps: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          card_id?: string
          cert_id?: string
          changed_at?: string
          created_at?: string
          due_at?: string
          ease?: number
          first_review_at?: string
          id?: string
          interval_days?: number
          lapses?: number
          reps?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cert_lesson_progress: {
        Row: {
          cert_id: string
          changed_at: string
          created_at: string
          id: string
          lesson_id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cert_id: string
          changed_at?: string
          created_at?: string
          id?: string
          lesson_id: string
          status: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          cert_id?: string
          changed_at?: string
          created_at?: string
          id?: string
          lesson_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cert_question_attempts: {
        Row: {
          cert_id: string
          confidence: string | null
          correct: boolean
          created_at: string
          exam_attempt_id: string | null
          given_answer: string[]
          id: string
          mode: string
          question_id: string
          skill_ids: string[]
          time_s: number
          user_id: string
        }
        Insert: {
          cert_id: string
          confidence?: string | null
          correct: boolean
          created_at?: string
          exam_attempt_id?: string | null
          given_answer: string[]
          id?: string
          mode: string
          question_id: string
          skill_ids: string[]
          time_s: number
          user_id?: string
        }
        Update: {
          cert_id?: string
          confidence?: string | null
          correct?: boolean
          created_at?: string
          exam_attempt_id?: string | null
          given_answer?: string[]
          id?: string
          mode?: string
          question_id?: string
          skill_ids?: string[]
          time_s?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cert_question_attempts_exam_attempt_id_fkey"
            columns: ["exam_attempt_id"]
            isOneToOne: false
            referencedRelation: "cert_exam_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      cert_settings: {
        Row: {
          active_cert_id: string
          changed_at: string
          content_mode: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active_cert_id: string
          changed_at?: string
          content_mode?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          active_cert_id?: string
          changed_at?: string
          content_mode?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      day_events: {
        Row: {
          all_day: boolean
          calendar_id: string
          created_at: string
          ends_at: string
          google_event_id: string
          id: string
          location: string | null
          starts_at: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          all_day?: boolean
          calendar_id: string
          created_at?: string
          ends_at: string
          google_event_id: string
          id?: string
          location?: string | null
          starts_at: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          all_day?: boolean
          calendar_id?: string
          created_at?: string
          ends_at?: string
          google_event_id?: string
          id?: string
          location?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      day_plans: {
        Row: {
          blocks: Json
          created_at: string
          day: string
          id: string
          model: string
          summary: string
          unscheduled_task_ids: Json
          user_id: string
        }
        Insert: {
          blocks?: Json
          created_at?: string
          day: string
          id?: string
          model: string
          summary: string
          unscheduled_task_ids?: Json
          user_id?: string
        }
        Update: {
          blocks?: Json
          created_at?: string
          day?: string
          id?: string
          model?: string
          summary?: string
          unscheduled_task_ids?: Json
          user_id?: string
        }
        Relationships: []
      }
      day_tasks: {
        Row: {
          created_at: string
          done_at: string | null
          due_date: string | null
          estimate_min: number | null
          id: string
          notes: string | null
          priority: number
          scheduled_end: string | null
          scheduled_start: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          estimate_min?: number | null
          id?: string
          notes?: string | null
          priority?: number
          scheduled_end?: string | null
          scheduled_start?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          estimate_min?: number | null
          id?: string
          notes?: string | null
          priority?: number
          scheduled_end?: string | null
          scheduled_start?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      grocery_items: {
        Row: {
          category: string
          checked_at: string | null
          created_at: string
          id: string
          meal_plan_id: string | null
          name: string
          quantity: string | null
          source: string
          store: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string
          checked_at?: string | null
          created_at?: string
          id?: string
          meal_plan_id?: string | null
          name: string
          quantity?: string | null
          source?: string
          store?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          category?: string
          checked_at?: string | null
          created_at?: string
          id?: string
          meal_plan_id?: string | null
          name?: string
          quantity?: string | null
          source?: string
          store?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "grocery_items_meal_plan_id_fkey"
            columns: ["meal_plan_id"]
            isOneToOne: false
            referencedRelation: "grocery_meal_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      grocery_meal_plans: {
        Row: {
          created_at: string
          days: Json
          id: string
          model: string
          summary: string
          user_id: string
          week_start: string
        }
        Insert: {
          created_at?: string
          days?: Json
          id?: string
          model: string
          summary: string
          user_id?: string
          week_start: string
        }
        Update: {
          created_at?: string
          days?: Json
          id?: string
          model?: string
          summary?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      grocery_profile: {
        Row: {
          created_at: string
          dislikes: string
          goal: string
          id: string
          kcal_target: number | null
          meals_per_day: number
          protein_g_target: number | null
          store_notes: string
          training_days: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dislikes?: string
          goal?: string
          id?: string
          kcal_target?: number | null
          meals_per_day?: number
          protein_g_target?: number | null
          store_notes?: string
          training_days?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          dislikes?: string
          goal?: string
          id?: string
          kcal_target?: number | null
          meals_per_day?: number
          protein_g_target?: number | null
          store_notes?: string
          training_days?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      news_digests: {
        Row: {
          created_at: string
          day: string
          id: string
          item_count: number
          model: string
          summary: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day: string
          id?: string
          item_count?: number
          model?: string
          summary: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          item_count?: number
          model?: string
          summary?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      news_items: {
        Row: {
          created_at: string
          day: string
          digest_id: string | null
          id: string
          importance: number
          published_at: string | null
          read_at: string | null
          source: string
          starred: boolean
          summary: string
          tags: string[]
          title: string
          url: string
          user_id: string
          why: string
        }
        Insert: {
          created_at?: string
          day: string
          digest_id?: string | null
          id?: string
          importance?: number
          published_at?: string | null
          read_at?: string | null
          source: string
          starred?: boolean
          summary: string
          tags?: string[]
          title: string
          url: string
          user_id?: string
          why?: string
        }
        Update: {
          created_at?: string
          day?: string
          digest_id?: string | null
          id?: string
          importance?: number
          published_at?: string | null
          read_at?: string | null
          source?: string
          starred?: boolean
          summary?: string
          tags?: string[]
          title?: string
          url?: string
          user_id?: string
          why?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_items_digest_id_fkey"
            columns: ["digest_id"]
            isOneToOne: false
            referencedRelation: "news_digests"
            referencedColumns: ["id"]
          },
        ]
      }
      news_profile: {
        Row: {
          created_at: string
          id: string
          max_items: number
          notes: string
          sources: Json
          topics: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          max_items?: number
          notes?: string
          sources?: Json
          topics?: string[]
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          max_items?: number
          notes?: string
          sources?: Json
          topics?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nutrition_entries: {
        Row: {
          carbs_g: number | null
          created_at: string
          day: string
          fat_g: number | null
          food_id: string | null
          id: string
          kcal: number
          meal: string
          name: string
          protein_g: number | null
          quantity_g: number
          updated_at: string
          user_id: string
        }
        Insert: {
          carbs_g?: number | null
          created_at?: string
          day: string
          fat_g?: number | null
          food_id?: string | null
          id?: string
          kcal: number
          meal: string
          name: string
          protein_g?: number | null
          quantity_g: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          carbs_g?: number | null
          created_at?: string
          day?: string
          fat_g?: number | null
          food_id?: string | null
          id?: string
          kcal?: number
          meal?: string
          name?: string
          protein_g?: number | null
          quantity_g?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nutrition_entries_food_id_fkey"
            columns: ["food_id"]
            isOneToOne: false
            referencedRelation: "nutrition_foods"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_foods: {
        Row: {
          brand: string | null
          carbs_g: number | null
          category: string | null
          created_at: string
          fat_g: number | null
          fiber_g: number | null
          id: string
          is_favorite: boolean
          kcal: number
          name: string
          protein_g: number | null
          salt_g: number | null
          search_text: string | null
          serving_g: number | null
          serving_label: string | null
          source: string
          source_ref: string | null
          sugar_g: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          brand?: string | null
          carbs_g?: number | null
          category?: string | null
          created_at?: string
          fat_g?: number | null
          fiber_g?: number | null
          id?: string
          is_favorite?: boolean
          kcal: number
          name: string
          protein_g?: number | null
          salt_g?: number | null
          search_text?: string | null
          serving_g?: number | null
          serving_label?: string | null
          source: string
          source_ref?: string | null
          sugar_g?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          brand?: string | null
          carbs_g?: number | null
          category?: string | null
          created_at?: string
          fat_g?: number | null
          fiber_g?: number | null
          id?: string
          is_favorite?: boolean
          kcal?: number
          name?: string
          protein_g?: number | null
          salt_g?: number | null
          search_text?: string | null
          serving_g?: number | null
          serving_label?: string | null
          source?: string
          source_ref?: string | null
          sugar_g?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nutrition_profile: {
        Row: {
          activity: string
          birth_year: number | null
          created_at: string
          fat_pct: number
          goal: string
          height_cm: number | null
          id: string
          kcal_override: number | null
          protein_g_kg: number
          rate_kg_week: number
          sex: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          activity?: string
          birth_year?: number | null
          created_at?: string
          fat_pct?: number
          goal?: string
          height_cm?: number | null
          id?: string
          kcal_override?: number | null
          protein_g_kg?: number
          rate_kg_week?: number
          sex?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          activity?: string
          birth_year?: number | null
          created_at?: string
          fat_pct?: number
          goal?: string
          height_cm?: number | null
          id?: string
          kcal_override?: number | null
          protein_g_kg?: number
          rate_kg_week?: number
          sex?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nutrition_scans: {
        Row: {
          created_at: string
          day: string
          id: string
          items: Json
          meal: string
          model: string
          note: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day: string
          id?: string
          items?: Json
          meal: string
          model: string
          note?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          items?: Json
          meal?: string
          model?: string
          note?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nutrition_weights: {
        Row: {
          created_at: string
          day: string
          id: string
          updated_at: string
          user_id: string
          weight_kg: number
        }
        Insert: {
          created_at?: string
          day: string
          id?: string
          updated_at?: string
          user_id?: string
          weight_kg: number
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          updated_at?: string
          user_id?: string
          weight_kg?: number
        }
        Relationships: []
      }
      piano_log: {
        Row: {
          created_at: string
          day: string
          duration_s: number
          id: string
          kind: string
          ref: string
          score: number | null
          tempo_pct: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          day: string
          duration_s?: number
          id?: string
          kind: string
          ref: string
          score?: number | null
          tempo_pct?: number | null
          user_id?: string
        }
        Update: {
          created_at?: string
          day?: string
          duration_s?: number
          id?: string
          kind?: string
          ref?: string
          score?: number | null
          tempo_pct?: number | null
          user_id?: string
        }
        Relationships: []
      }
      piano_plans: {
        Row: {
          coach_note: string | null
          created_at: string
          days: Json
          id: string
          model: string
          summary: string
          theme: string
          user_id: string
          week_start: string
        }
        Insert: {
          coach_note?: string | null
          created_at?: string
          days?: Json
          id?: string
          model: string
          summary: string
          theme: string
          user_id?: string
          week_start: string
        }
        Update: {
          coach_note?: string | null
          created_at?: string
          days?: Json
          id?: string
          model?: string
          summary?: string
          theme?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      piano_profile: {
        Row: {
          created_at: string
          days_per_week: number
          id: string
          level: number
          minutes_per_session: number
          note_names: string
          notes: string
          octave_free: boolean
          styles: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          days_per_week?: number
          id?: string
          level?: number
          minutes_per_session?: number
          note_names?: string
          notes?: string
          octave_free?: boolean
          styles?: string[]
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          days_per_week?: number
          id?: string
          level?: number
          minutes_per_session?: number
          note_names?: string
          notes?: string
          octave_free?: boolean
          styles?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      training_profile: {
        Row: {
          created_at: string
          days_per_week: number
          equipment: string[]
          goal: string
          id: string
          level: string
          location: string
          notes: string
          preferred_days: number[]
          split: string
          session_min: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          days_per_week?: number
          equipment?: string[]
          goal?: string
          id?: string
          level?: string
          location?: string
          notes?: string
          preferred_days?: number[]
          split?: string
          session_min?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          days_per_week?: number
          equipment?: string[]
          goal?: string
          id?: string
          level?: string
          location?: string
          notes?: string
          preferred_days?: number[]
          split?: string
          session_min?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      training_programs: {
        Row: {
          coach_note: string | null
          created_at: string
          days: Json
          deload: boolean
          id: string
          model: string
          summary: string
          user_id: string
          week_start: string
        }
        Insert: {
          coach_note?: string | null
          created_at?: string
          days?: Json
          deload?: boolean
          id?: string
          model: string
          summary: string
          user_id?: string
          week_start: string
        }
        Update: {
          coach_note?: string | null
          created_at?: string
          days?: Json
          deload?: boolean
          id?: string
          model?: string
          summary?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      training_sessions: {
        Row: {
          created_at: string
          day: string
          duration_s: number
          entries: Json
          feeling: number | null
          finished_at: string | null
          id: string
          kind: string
          notes: string
          started_at: string
          title: string
          updated_at: string
          user_id: string
          week_start: string
        }
        Insert: {
          created_at?: string
          day: string
          duration_s?: number
          entries?: Json
          feeling?: number | null
          finished_at?: string | null
          id?: string
          kind: string
          notes?: string
          started_at: string
          title: string
          updated_at?: string
          user_id?: string
          week_start: string
        }
        Update: {
          created_at?: string
          day?: string
          duration_s?: number
          entries?: Json
          feeling?: number | null
          finished_at?: string | null
          id?: string
          kind?: string
          notes?: string
          started_at?: string
          title?: string
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      wealth_accounts: {
        Row: {
          archived: boolean
          category: string
          created_at: string
          currency: string
          external_ref: string | null
          id: string
          institution: string | null
          name: string
          source: string
          updated_at: string
          user_id: string
        }
        Insert: {
          archived?: boolean
          category: string
          created_at?: string
          currency?: string
          external_ref?: string | null
          id?: string
          institution?: string | null
          name: string
          source?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          category?: string
          created_at?: string
          currency?: string
          external_ref?: string | null
          id?: string
          institution?: string | null
          name?: string
          source?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      wealth_goals: {
        Row: {
          created_at: string
          expected_return: number
          id: string
          name: string
          scope: string | null
          target_date: string
          target_eur: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expected_return?: number
          id?: string
          name: string
          scope?: string | null
          target_date: string
          target_eur: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          expected_return?: number
          id?: string
          name?: string
          scope?: string | null
          target_date?: string
          target_eur?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      wealth_holdings: {
        Row: {
          account_id: string
          as_of: string
          asset_class: string
          avg_cost: number | null
          created_at: string
          currency: string
          id: string
          name: string | null
          price: number
          quantity: number
          symbol: string
          user_id: string
          value_eur: number
        }
        Insert: {
          account_id: string
          as_of: string
          asset_class: string
          avg_cost?: number | null
          created_at?: string
          currency: string
          id?: string
          name?: string | null
          price: number
          quantity: number
          symbol: string
          user_id?: string
          value_eur: number
        }
        Update: {
          account_id?: string
          as_of?: string
          asset_class?: string
          avg_cost?: number | null
          created_at?: string
          currency?: string
          id?: string
          name?: string | null
          price?: number
          quantity?: number
          symbol?: string
          user_id?: string
          value_eur?: number
        }
        Relationships: [
          {
            foreignKeyName: "wealth_holdings_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "wealth_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      wealth_snapshots: {
        Row: {
          account_id: string
          as_of: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
          value: number
          value_eur: number
        }
        Insert: {
          account_id: string
          as_of: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
          value: number
          value_eur: number
        }
        Update: {
          account_id?: string
          as_of?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
          value?: number
          value_eur?: number
        }
        Relationships: [
          {
            foreignKeyName: "wealth_snapshots_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "wealth_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      nutrition_normalize: { Args: { t: string }; Returns: string }
      nutrition_search: {
        Args: { max_results?: number; q: string }
        Returns: {
          brand: string | null
          carbs_g: number | null
          category: string | null
          created_at: string
          fat_g: number | null
          fiber_g: number | null
          id: string
          is_favorite: boolean
          kcal: number
          name: string
          protein_g: number | null
          salt_g: number | null
          search_text: string | null
          serving_g: number | null
          serving_label: string | null
          source: string
          source_ref: string | null
          sugar_g: number | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "nutrition_foods"
          isOneToOne: false
          isSetofReturn: true
        }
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
