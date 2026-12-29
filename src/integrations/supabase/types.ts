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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_credentials: {
        Row: {
          created_at: string
          id: boolean
          password_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: boolean
          password_hash: string
        }
        Update: {
          created_at?: string
          id?: boolean
          password_hash?: string
        }
        Relationships: []
      }
      blocked_ips: {
        Row: {
          created_at: string
          event_id: string
          id: string
          ip_address: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          ip_address: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          ip_address?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_ips_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          code: string
          created_at: string
          created_by: string
          id: string
          image_url: string | null
          is_featured: boolean
          moderation_enabled: boolean
          pin: string | null
          slug: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string
          id?: string
          image_url?: string | null
          is_featured?: boolean
          moderation_enabled?: boolean
          pin?: string | null
          slug: string
          status?: string
          title: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          id?: string
          image_url?: string | null
          is_featured?: boolean
          moderation_enabled?: boolean
          pin?: string | null
          slug?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      poll_responses: {
        Row: {
          created_at: string
          id: string
          option_index: number
          poll_id: string
          response_text: string | null
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          option_index: number
          poll_id: string
          response_text?: string | null
          voter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          option_index?: number
          poll_id?: string
          response_text?: string | null
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_responses_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          created_at: string
          event_id: string
          id: string
          is_active: boolean
          options: NonNullable<Json>
          poll_type: string
          question: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          is_active?: boolean
          options?: NonNullable<Json>
          poll_type?: string
          question: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          is_active?: boolean
          options?: NonNullable<Json>
          poll_type?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "polls_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      question_votes: {
        Row: {
          created_at: string
          id: string
          question_id: string
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          question_id: string
          voter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          question_id?: string
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_votes_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          author_name: string | null
          created_at: string
          event_id: string
          id: string
          ip_address: string | null
          is_answered: boolean
          is_approved: boolean
          is_hidden: boolean
          is_highlighted: boolean
          text: string
          votes: number
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          created_at?: string
          event_id: string
          id?: string
          ip_address?: string | null
          is_answered?: boolean
          is_approved?: boolean
          is_hidden?: boolean
          is_highlighted?: boolean
          text: string
          votes?: number
        }
        Update: {
          author_name?: string | null
          created_at?: string
          event_id?: string
          id?: string
          ip_address?: string | null
          is_answered?: boolean
          is_approved?: boolean
          is_hidden?: boolean
          is_highlighted?: boolean
          text?: string
          votes?: number
        }
        Relationships: [
          {
            foreignKeyName: "questions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_create_event: {
        Args: {
          admin_password: string
          event_code: string
          event_image_url: string
          event_is_featured: boolean
          event_moderation_enabled: boolean
          event_pin: string
          event_slug: string
          event_title: string
        }
        Returns: {
          code: string
          created_at: string
          created_by: string
          id: string
          image_url: string | null
          is_featured: boolean
          moderation_enabled: boolean
          pin: string | null
          slug: string
          status: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_create_poll: {
        Args: {
          admin_password: string
          poll_kind: string
          poll_options: Json
          poll_question: string
          target_event_id: string
        }
        Returns: {
          created_at: string
          event_id: string
          id: string
          is_active: boolean
          options: NonNullable<Json>
          poll_type: string
          question: string
        }
        SetofOptions: {
          from: "*"
          to: "polls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_create_question: {
        Args: {
          admin_password: string
          question_author_name: string
          question_is_approved: boolean
          question_text: string
          target_event_id: string
        }
        Returns: {
          author_name: string | null
          created_at: string
          event_id: string
          id: string
          ip_address: string | null
          is_answered: boolean
          is_approved: boolean
          is_hidden: boolean
          is_highlighted: boolean
          text: string
          votes: number
        }
        SetofOptions: {
          from: "*"
          to: "questions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_delete_event: {
        Args: { admin_password: string; target_event_id: string }
        Returns: undefined
      }
      admin_delete_poll: {
        Args: { admin_password: string; target_poll_id: string }
        Returns: undefined
      }
      admin_delete_question: {
        Args: { admin_password: string; target_question_id: string }
        Returns: undefined
      }
      admin_get_questions: {
        Args: { admin_password: string; target_event_id: string }
        Returns: {
          author_name: string | null
          created_at: string
          event_id: string
          id: string
          ip_address: string | null
          is_answered: boolean
          is_approved: boolean
          is_hidden: boolean
          is_highlighted: boolean
          text: string
          votes: number
        }[]
        SetofOptions: {
          from: "*"
          to: "questions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_update_event: {
        Args: {
          admin_password: string
          new_is_featured: boolean
          new_status: string
          new_title: string
          target_event_id: string
        }
        Returns: undefined
      }
      admin_update_poll_active: {
        Args: {
          admin_password: string
          new_is_active: boolean
          target_poll_id: string
        }
        Returns: undefined
      }
      admin_update_question: {
        Args: {
          admin_password: string
          new_is_answered: boolean
          new_is_approved: boolean
          new_is_hidden: boolean
          new_is_highlighted: boolean
          new_votes: number
          target_question_id: string
        }
        Returns: undefined
      }
      get_poll_results: {
        Args: { target_poll_id: string }
        Returns: {
          option_index: number
          vote_count: number
        }[]
      }
      get_star_poll_response_texts: {
        Args: { target_poll_ids: string[] }
        Returns: {
          poll_id: string
          response_text: string
        }[]
      }
      get_voted_polls: {
        Args: { target_event_id: string; target_voter_id: string }
        Returns: {
          option_index: number
          poll_id: string
        }[]
      }
      get_voted_question_ids: {
        Args: { target_event_id: string; target_voter_id: string }
        Returns: string[]
      }
      toggle_question_vote: {
        Args: { target_question_id: string; target_voter_id: string }
        Returns: boolean
      }
      unvote_poll: {
        Args: { target_poll_id: string; target_voter_id: string }
        Returns: undefined
      }
      verify_admin_password: {
        Args: { candidate_password: string }
        Returns: boolean
      }
      vote_poll: {
        Args: {
          new_response_text: string
          target_option_index: number
          target_poll_id: string
          target_voter_id: string
        }
        Returns: undefined
      }
      vote_question: {
        Args: { target_question_id: string; vote_delta: number }
        Returns: number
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
