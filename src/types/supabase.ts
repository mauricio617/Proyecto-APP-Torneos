export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string | null
          role: string
        }
        Insert: {
          id: string
          full_name?: string | null
          role?: string
        }
        Update: {
          id?: string
          full_name?: string | null
          role?: string
        }
      }
      tournaments: {
        Row: {
          id: number
          name: string
          year: number
          created_at: string
        }
        Insert: {
          id?: number
          name: string
          year: number
          created_at?: string
        }
        Update: {
          id?: number
          name?: string
          year?: number
          created_at?: string
        }
      }
      teams: {
        Row: {
          id: number
          name: string
          delegate_id: string | null
          created_at: string
        }
        Insert: {
          id?: number
          name: string
          delegate_id?: string | null
          created_at?: string
        }
        Update: {
          id?: number
          name?: string
          delegate_id?: string | null
          created_at?: string
        }
      }
      players: {
        Row: {
          id: number
          team_id: number
          full_name: string
          id_card: string
          birth_date: string
          jersey_number: number
          player_type: string
          status: string
          photo_url: string | null
        }
        Insert: {
          id?: number
          team_id: number
          full_name: string
          id_card: string
          birth_date: string
          jersey_number: number
          player_type: string
          status?: string
          photo_url?: string | null
        }
        Update: {
          id?: number
          team_id?: number
          full_name?: string
          id_card?: string
          birth_date?: string
          jersey_number?: number
          player_type?: string
          status?: string
          photo_url?: string | null
        }
      }
      documents: {
        Row: {
          id: number
          player_id: number
          document_type: string
          file_url: string
          uploaded_at: string
        }
        Insert: {
          id?: number
          player_id: number
          document_type: string
          file_url: string
          uploaded_at?: string
        }
        Update: {
          id?: number
          player_id?: number
          document_type?: string
          file_url?: string
          uploaded_at?: string
        }
      }
      phases: {
        Row: {
          id: number
          tournament_id: number
          name: string
          phase_order: number
          format: string
          config: Json | null
          has_bonus: boolean
        }
        Insert: {
          id?: number
          tournament_id: number
          name: string
          phase_order: number
          format: string
          config?: Json | null
          has_bonus?: boolean
        }
        Update: {
          id?: number
          tournament_id?: number
          name?: string
          phase_order?: number
          format?: string
          config?: Json | null
          has_bonus?: boolean
        }
      }
      matches: {
        Row: {
          id: number
          phase_id: number
          match_date: string | null
          home_team_id: number | null
          away_team_id: number | null
          home_score: number | null
          away_score: number | null
          status: string
        }
        Insert: {
          id?: number
          phase_id: number
          match_date?: string | null
          home_team_id?: number | null
          away_team_id?: number | null
          home_score?: number | null
          away_score?: number | null
          status?: string
        }
        Update: {
          id?: number
          phase_id?: number
          match_date?: string | null
          home_team_id?: number | null
          away_team_id?: number | null
          home_score?: number | null
          away_score?: number | null
          status?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}