export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      analytics_events: {
        Row: {
          created_at: string;
          event_name: string;
          id: number;
          locale: string | null;
          page_path: string | null;
          properties: NonNullable<Json>;
          referrer: string | null;
          session_id: string | null;
          theme: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_name: string;
          id?: never;
          locale?: string | null;
          page_path?: string | null;
          properties?: NonNullable<Json>;
          referrer?: string | null;
          session_id?: string | null;
          theme?: string | null;
        };
        Update: {
          created_at?: string;
          event_name?: string;
          id?: never;
          locale?: string | null;
          page_path?: string | null;
          properties?: NonNullable<Json>;
          referrer?: string | null;
          session_id?: string | null;
          theme?: string | null;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          diff: NonNullable<Json>;
          id: string;
          ip_hash: string | null;
          target_id: string | null;
          target_table: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          diff?: NonNullable<Json>;
          id?: string;
          ip_hash?: string | null;
          target_id?: string | null;
          target_table?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          diff?: NonNullable<Json>;
          id?: string;
          ip_hash?: string | null;
          target_id?: string | null;
          target_table?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      faqs: {
        Row: {
          answer_ar: string | null;
          answer_en: string | null;
          created_at: string;
          id: string;
          is_published: boolean;
          question_ar: string | null;
          question_en: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answer_ar?: string | null;
          answer_en?: string | null;
          created_at?: string;
          id?: string;
          is_published?: boolean;
          question_ar?: string | null;
          question_en: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          answer_ar?: string | null;
          answer_en?: string | null;
          created_at?: string;
          id?: string;
          is_published?: boolean;
          question_ar?: string | null;
          question_en?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      inquiries: {
        Row: {
          attachment_url: string | null;
          budget_range: string | null;
          company: string | null;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          internal_notes: string | null;
          ip_hash: string | null;
          message: string;
          phone: string | null;
          project_type: string | null;
          referral_source: string | null;
          solution_interest: string | null;
          source_locale: string | null;
          status: Database["public"]["Enums"]["inquiry_status"];
          timeline: string | null;
          turnstile_token_hash: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attachment_url?: string | null;
          budget_range?: string | null;
          company?: string | null;
          created_at?: string;
          email: string;
          full_name: string;
          id?: string;
          internal_notes?: string | null;
          ip_hash?: string | null;
          message: string;
          phone?: string | null;
          project_type?: string | null;
          referral_source?: string | null;
          solution_interest?: string | null;
          source_locale?: string | null;
          status?: Database["public"]["Enums"]["inquiry_status"];
          timeline?: string | null;
          turnstile_token_hash?: string | null;
          updated_at?: string;
        };
        Update: {
          attachment_url?: string | null;
          budget_range?: string | null;
          company?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          internal_notes?: string | null;
          ip_hash?: string | null;
          message?: string;
          phone?: string | null;
          project_type?: string | null;
          referral_source?: string | null;
          solution_interest?: string | null;
          source_locale?: string | null;
          status?: Database["public"]["Enums"]["inquiry_status"];
          timeline?: string | null;
          turnstile_token_hash?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      nav_links: {
        Row: {
          created_at: string;
          href: string;
          id: string;
          is_visible: boolean;
          label_ar: string | null;
          label_en: string;
          location: Database["public"]["Enums"]["nav_location"];
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          href: string;
          id?: string;
          is_visible?: boolean;
          label_ar?: string | null;
          label_en: string;
          location: Database["public"]["Enums"]["nav_location"];
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          href?: string;
          id?: string;
          is_visible?: boolean;
          label_ar?: string | null;
          label_en?: string;
          location?: Database["public"]["Enums"]["nav_location"];
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      portfolio_items: {
        Row: {
          client_ar: string | null;
          client_en: string | null;
          cover_image_url: string | null;
          created_at: string;
          gallery: NonNullable<Json>;
          id: string;
          is_published: boolean;
          slug: string;
          sort_order: number;
          summary_ar: string | null;
          summary_en: string | null;
          tags: string[];
          title_ar: string | null;
          title_en: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          client_ar?: string | null;
          client_en?: string | null;
          cover_image_url?: string | null;
          created_at?: string;
          gallery?: NonNullable<Json>;
          id?: string;
          is_published?: boolean;
          slug: string;
          sort_order?: number;
          summary_ar?: string | null;
          summary_en?: string | null;
          tags?: string[];
          title_ar?: string | null;
          title_en: string;
          updated_at?: string;
        };
        Update: {
          client_ar?: string | null;
          client_en?: string | null;
          cover_image_url?: string | null;
          created_at?: string;
          gallery?: NonNullable<Json>;
          id?: string;
          is_published?: boolean;
          slug?: string;
          sort_order?: number;
          summary_ar?: string | null;
          summary_en?: string | null;
          tags?: string[];
          title_ar?: string | null;
          title_en?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      process_steps: {
        Row: {
          created_at: string;
          description_ar: string | null;
          description_en: string | null;
          icon: string | null;
          id: string;
          sort_order: number;
          step_number: number;
          title_ar: string | null;
          title_en: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          icon?: string | null;
          id?: string;
          sort_order?: number;
          step_number: number;
          title_ar?: string | null;
          title_en: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          icon?: string | null;
          id?: string;
          sort_order?: number;
          step_number?: number;
          title_ar?: string | null;
          title_en?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string;
          full_name: string | null;
          id: string;
          invited_by: string | null;
          is_active: boolean;
          role: Database["public"]["Enums"]["role"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email: string;
          full_name?: string | null;
          id: string;
          invited_by?: string | null;
          is_active?: boolean;
          role?: Database["public"]["Enums"]["role"];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string | null;
          id?: string;
          invited_by?: string | null;
          is_active?: boolean;
          role?: Database["public"]["Enums"]["role"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      sections_visibility: {
        Row: {
          created_at: string;
          is_visible: boolean;
          section_id: Database["public"]["Enums"]["site_section"];
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          is_visible?: boolean;
          section_id: Database["public"]["Enums"]["site_section"];
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          created_at?: string;
          is_visible?: boolean;
          section_id?: Database["public"]["Enums"]["site_section"];
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "sections_visibility_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      seo_metadata: {
        Row: {
          canonical_url: string | null;
          created_at: string;
          description_ar: string | null;
          description_en: string | null;
          id: string;
          og_image_url: string | null;
          page_key: string;
          title_ar: string | null;
          title_en: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          canonical_url?: string | null;
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          og_image_url?: string | null;
          page_key: string;
          title_ar?: string | null;
          title_en?: string | null;
          updated_at?: string;
        };
        Update: {
          canonical_url?: string | null;
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          og_image_url?: string | null;
          page_key?: string;
          title_ar?: string | null;
          title_en?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      services: {
        Row: {
          created_at: string;
          cta_label_ar: string | null;
          cta_label_en: string | null;
          description_ar: string | null;
          description_en: string | null;
          highlights_ar: NonNullable<Json>;
          highlights_en: NonNullable<Json>;
          icon: string | null;
          id: string;
          is_published: boolean;
          slug: string;
          sort_order: number;
          summary_ar: string | null;
          summary_en: string | null;
          title_ar: string | null;
          title_en: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          cta_label_ar?: string | null;
          cta_label_en?: string | null;
          description_ar?: string | null;
          description_en?: string | null;
          highlights_ar?: NonNullable<Json>;
          highlights_en?: NonNullable<Json>;
          icon?: string | null;
          id?: string;
          is_published?: boolean;
          slug: string;
          sort_order?: number;
          summary_ar?: string | null;
          summary_en?: string | null;
          title_ar?: string | null;
          title_en: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          cta_label_ar?: string | null;
          cta_label_en?: string | null;
          description_ar?: string | null;
          description_en?: string | null;
          highlights_ar?: NonNullable<Json>;
          highlights_en?: NonNullable<Json>;
          icon?: string | null;
          id?: string;
          is_published?: boolean;
          slug?: string;
          sort_order?: number;
          summary_ar?: string | null;
          summary_en?: string | null;
          title_ar?: string | null;
          title_en?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          created_at: string;
          id: string;
          is_public: boolean;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_public?: boolean;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_public?: boolean;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "site_settings_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      solutions: {
        Row: {
          created_at: string;
          cta_label_ar: string | null;
          cta_label_en: string | null;
          highlights_ar: NonNullable<Json>;
          highlights_en: NonNullable<Json>;
          id: string;
          is_published: boolean;
          pitch_ar: string | null;
          pitch_en: string | null;
          slug: string;
          sort_order: number;
          title_ar: string | null;
          title_en: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          cta_label_ar?: string | null;
          cta_label_en?: string | null;
          highlights_ar?: NonNullable<Json>;
          highlights_en?: NonNullable<Json>;
          id?: string;
          is_published?: boolean;
          pitch_ar?: string | null;
          pitch_en?: string | null;
          slug: string;
          sort_order?: number;
          title_ar?: string | null;
          title_en: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          cta_label_ar?: string | null;
          cta_label_en?: string | null;
          highlights_ar?: NonNullable<Json>;
          highlights_en?: NonNullable<Json>;
          id?: string;
          is_published?: boolean;
          pitch_ar?: string | null;
          pitch_en?: string | null;
          slug?: string;
          sort_order?: number;
          title_ar?: string | null;
          title_en?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["role"];
      };
      get_dashboard_metrics: { Args: { p_days?: number }; Returns: Json };
      get_site_settings: { Args: { p_keys?: string[] }; Returns: Json };
      has_any_role: {
        Args: { _roles: Database["public"]["Enums"]["role"][] };
        Returns: boolean;
      };
      has_role: {
        Args: { _role: Database["public"]["Enums"]["role"] };
        Returns: boolean;
      };
      jsonb_exact_keys: {
        Args: { p_keys: string[]; p_value: Json };
        Returns: boolean;
      };
      submit_inquiry: {
        Args: {
          p_attachment_url?: string;
          p_budget_range?: string;
          p_company?: string;
          p_email: string;
          p_full_name: string;
          p_ip_hash?: string;
          p_message: string;
          p_phone?: string;
          p_project_type?: string;
          p_referral_source?: string;
          p_solution_interest?: string;
          p_source_locale?: string;
          p_timeline?: string;
          p_turnstile_token_hash?: string;
        };
        Returns: string;
      };
      toggle_section_visibility: {
        Args: {
          p_is_visible: boolean;
          p_section_id: Database["public"]["Enums"]["site_section"];
        };
        Returns: {
          created_at: string;
          is_visible: boolean;
          section_id: Database["public"]["Enums"]["site_section"];
          updated_at: string;
          updated_by: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "sections_visibility";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      update_lead_status: {
        Args: {
          p_inquiry_id: string;
          p_internal_notes?: string;
          p_status: Database["public"]["Enums"]["inquiry_status"];
        };
        Returns: {
          attachment_url: string | null;
          budget_range: string | null;
          company: string | null;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          internal_notes: string | null;
          ip_hash: string | null;
          message: string;
          phone: string | null;
          project_type: string | null;
          referral_source: string | null;
          solution_interest: string | null;
          source_locale: string | null;
          status: Database["public"]["Enums"]["inquiry_status"];
          timeline: string | null;
          turnstile_token_hash: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "inquiries";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      update_site_settings: {
        Args: { p_key: string; p_value: Json };
        Returns: {
          created_at: string;
          id: string;
          is_public: boolean;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        SetofOptions: {
          from: "*";
          to: "site_settings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
    };
    Enums: {
      inquiry_status: "new" | "in_review" | "contacted" | "won" | "archived";
      nav_location: "header" | "footer";
      role: "super_admin" | "content_editor" | "lead_manager" | "viewer";
      site_section:
        "hero" | "services" | "solutions" | "process" | "portfolio" | "faq" | "contact" | "footer";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      inquiry_status: ["new", "in_review", "contacted", "won", "archived"],
      nav_location: ["header", "footer"],
      role: ["super_admin", "content_editor", "lead_manager", "viewer"],
      site_section: [
        "hero",
        "services",
        "solutions",
        "process",
        "portfolio",
        "faq",
        "contact",
        "footer",
      ],
    },
  },
} as const;
