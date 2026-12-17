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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          address_line: string
          apartment: string | null
          created_at: string
          entrance: string | null
          floor: string | null
          id: string
          is_default: boolean
          label: string
          landmark: string | null
          lat: number
          lng: number
          location: unknown
          user_id: string
        }
        Insert: {
          address_line: string
          apartment?: string | null
          created_at?: string
          entrance?: string | null
          floor?: string | null
          id?: string
          is_default?: boolean
          label?: string
          landmark?: string | null
          lat: number
          lng: number
          location?: unknown
          user_id: string
        }
        Update: {
          address_line?: string
          apartment?: string | null
          created_at?: string
          entrance?: string | null
          floor?: string | null
          id?: string
          is_default?: boolean
          label?: string
          landmark?: string | null
          lat?: number
          lng?: number
          location?: unknown
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admins: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      batches: {
        Row: {
          cook_id: string
          created_at: string
          dish_id: string
          id: string
          offers_delivery: boolean
          offers_pickup: boolean
          order_deadline: string
          portions_left: number
          portions_total: number
          price: number
          ready_at: string
          schedule_entry_id: string | null
          status: Database["public"]["Enums"]["batch_status"]
        }
        Insert: {
          cook_id: string
          created_at?: string
          dish_id: string
          id?: string
          offers_delivery: boolean
          offers_pickup: boolean
          order_deadline: string
          portions_left: number
          portions_total: number
          price: number
          ready_at: string
          schedule_entry_id?: string | null
          status?: Database["public"]["Enums"]["batch_status"]
        }
        Update: {
          cook_id?: string
          created_at?: string
          dish_id?: string
          id?: string
          offers_delivery?: boolean
          offers_pickup?: boolean
          order_deadline?: string
          portions_left?: number
          portions_total?: number
          price?: number
          ready_at?: string
          schedule_entry_id?: string | null
          status?: Database["public"]["Enums"]["batch_status"]
        }
        Relationships: [
          {
            foreignKeyName: "batches_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_dish_id_cook_id_fkey"
            columns: ["dish_id", "cook_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id", "cook_id"]
          },
          {
            foreignKeyName: "batches_schedule_entry_id_fkey"
            columns: ["schedule_entry_id"]
            isOneToOne: false
            referencedRelation: "schedule_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          id: number
          mxik_code: string | null
          name_en: string
          name_ru: string
          name_uz: string
          package_code: string | null
          slug: string
          sort_order: number
        }
        Insert: {
          id?: never
          mxik_code?: string | null
          name_en: string
          name_ru: string
          name_uz: string
          package_code?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          id?: never
          mxik_code?: string | null
          name_en?: string
          name_ru?: string
          name_uz?: string
          package_code?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      cook_documents: {
        Row: {
          cook_id: string
          created_at: string
          id: string
          kind: string
          storage_path: string
        }
        Insert: {
          cook_id: string
          created_at?: string
          id?: string
          kind: string
          storage_path: string
        }
        Update: {
          cook_id?: string
          created_at?: string
          id?: string
          kind?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "cook_documents_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
        ]
      }
      cook_photos: {
        Row: {
          cook_id: string
          id: string
          sort_order: number
          storage_path: string
        }
        Insert: {
          cook_id: string
          id?: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          cook_id?: string
          id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "cook_photos_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
        ]
      }
      cook_private: {
        Row: {
          address_line: string
          apartment: string | null
          cook_id: string
          landmark: string | null
          lat: number
          lng: number
          location: unknown
        }
        Insert: {
          address_line: string
          apartment?: string | null
          cook_id: string
          landmark?: string | null
          lat: number
          lng: number
          location?: unknown
        }
        Update: {
          address_line?: string
          apartment?: string | null
          cook_id?: string
          landmark?: string | null
          lat?: number
          lng?: number
          location?: unknown
        }
        Relationships: [
          {
            foreignKeyName: "cook_private_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: true
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
        ]
      }
      cooks: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          bio: string | null
          completed_orders: number
          created_at: string
          delivery_fee: number
          delivery_radius_m: number
          display_name: string
          district_id: number
          id: string
          is_on_vacation: boolean
          is_verified: boolean
          offers_delivery: boolean
          offers_pickup: boolean
          photo_path: string | null
          public_lat: number
          public_lng: number
          public_location: unknown
          rating_avg: number
          rating_count: number
          rejection_reason: string | null
          status: Database["public"]["Enums"]["cook_status"]
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          bio?: string | null
          completed_orders?: number
          created_at?: string
          delivery_fee?: number
          delivery_radius_m?: number
          display_name: string
          district_id: number
          id: string
          is_on_vacation?: boolean
          is_verified?: boolean
          offers_delivery?: boolean
          offers_pickup?: boolean
          photo_path?: string | null
          public_lat: number
          public_lng: number
          public_location?: unknown
          rating_avg?: number
          rating_count?: number
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["cook_status"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          bio?: string | null
          completed_orders?: number
          created_at?: string
          delivery_fee?: number
          delivery_radius_m?: number
          display_name?: string
          district_id?: number
          id?: string
          is_on_vacation?: boolean
          is_verified?: boolean
          offers_delivery?: boolean
          offers_pickup?: boolean
          photo_path?: string | null
          public_lat?: number
          public_lng?: number
          public_location?: unknown
          rating_avg?: number
          rating_count?: number
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["cook_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cooks_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cooks_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dish_photos: {
        Row: {
          dish_id: string
          id: string
          sort_order: number
          storage_path: string
        }
        Insert: {
          dish_id: string
          id?: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          dish_id?: string
          id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "dish_photos_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      dishes: {
        Row: {
          allergens: Database["public"]["Enums"]["allergen"][]
          category_id: number
          cook_id: string
          created_at: string
          description: string | null
          id: string
          ingredients: string | null
          is_archived: boolean
          is_hidden: boolean
          name: string
          portion_label: string | null
          price: number
          updated_at: string
        }
        Insert: {
          allergens: Database["public"]["Enums"]["allergen"][]
          category_id: number
          cook_id: string
          created_at?: string
          description?: string | null
          id?: string
          ingredients?: string | null
          is_archived?: boolean
          is_hidden?: boolean
          name: string
          portion_label?: string | null
          price: number
          updated_at?: string
        }
        Update: {
          allergens?: Database["public"]["Enums"]["allergen"][]
          category_id?: number
          cook_id?: string
          created_at?: string
          description?: string | null
          id?: string
          ingredients?: string | null
          is_archived?: boolean
          is_hidden?: boolean
          name?: string
          portion_label?: string | null
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dishes_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dishes_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
        ]
      }
      disputes: {
        Row: {
          created_at: string
          id: string
          opened_by: string | null
          order_id: string
          reason: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["dispute_status"]
        }
        Insert: {
          created_at?: string
          id?: string
          opened_by?: string | null
          order_id: string
          reason: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["dispute_status"]
        }
        Update: {
          created_at?: string
          id?: string
          opened_by?: string | null
          order_id?: string
          reason?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["dispute_status"]
        }
        Relationships: [
          {
            foreignKeyName: "disputes_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      districts: {
        Row: {
          center_lat: number
          center_lng: number
          id: number
          name_en: string
          name_ru: string
          name_uz: string
          slug: string
        }
        Insert: {
          center_lat: number
          center_lng: number
          id?: never
          name_en: string
          name_ru: string
          name_uz: string
          slug: string
        }
        Update: {
          center_lat?: number
          center_lng?: number
          id?: never
          name_en?: string
          name_ru?: string
          name_uz?: string
          slug?: string
        }
        Relationships: []
      }
      favorite_cooks: {
        Row: {
          cook_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          cook_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          cook_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorite_cooks_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorite_cooks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorite_dishes: {
        Row: {
          created_at: string
          dish_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dish_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          dish_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorite_dishes_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorite_dishes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_entries: {
        Row: {
          amount: number
          cook_id: string | null
          created_at: string
          created_by: string | null
          id: number
          note: string | null
          order_id: string | null
          payout_id: string | null
          type: Database["public"]["Enums"]["ledger_type"]
        }
        Insert: {
          amount: number
          cook_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: never
          note?: string | null
          order_id?: string | null
          payout_id?: string | null
          type: Database["public"]["Enums"]["ledger_type"]
        }
        Update: {
          amount?: number
          cook_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: never
          note?: string | null
          order_id?: string | null
          payout_id?: string | null
          type?: Database["public"]["Enums"]["ledger_type"]
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "payouts"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          is_hidden: boolean
          order_id: string
          read_at: string | null
          sender_id: string | null
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          order_id: string
          read_at?: string | null
          sender_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          order_id?: string
          read_at?: string | null
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_outbox: {
        Row: {
          attempts: number
          claimed_at: string | null
          created_at: string
          id: number
          kind: string
          payload: Json
          sent_at: string | null
          user_id: string
        }
        Insert: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          id?: never
          kind: string
          payload: Json
          sent_at?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          id?: never
          kind?: string
          payload?: Json
          sent_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      order_events: {
        Row: {
          actor_id: string | null
          actor_role: string
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: number
          order_id: string
          reason: string | null
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          actor_id?: string | null
          actor_role: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: never
          order_id: string
          reason?: string | null
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          actor_id?: string | null
          actor_role?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: never
          order_id?: string
          reason?: string | null
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          batch_id: string | null
          dish_id: string | null
          dish_name: string
          id: string
          line_total: number
          order_id: string
          quantity: number
          unit_price: number
        }
        Insert: {
          batch_id?: string | null
          dish_id?: string | null
          dish_name: string
          id?: string
          line_total: number
          order_id: string
          quantity: number
          unit_price: number
        }
        Update: {
          batch_id?: string | null
          dish_id?: string | null
          dish_name?: string
          id?: string
          line_total?: number
          order_id?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          buyer_id: string | null
          buyer_note: string | null
          cancel_reason: string | null
          closed_at: string | null
          code: string
          commission_amount: number
          commission_bps: number
          cook_earnings: number
          cook_id: string | null
          created_at: string
          delivered_at: string | null
          delivery_address: Json | null
          delivery_fee: number
          fulfillment: Database["public"]["Enums"]["fulfillment"]
          id: string
          idempotency_key: string
          payment_expires_at: string | null
          payment_method: Database["public"]["Enums"]["pay_method"]
          payment_status: Database["public"]["Enums"]["pay_status"]
          placed_at: string | null
          slot_end: string
          slot_start: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          buyer_id?: string | null
          buyer_note?: string | null
          cancel_reason?: string | null
          closed_at?: string | null
          code: string
          commission_amount: number
          commission_bps: number
          cook_earnings: number
          cook_id?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_address?: Json | null
          delivery_fee: number
          fulfillment: Database["public"]["Enums"]["fulfillment"]
          id?: string
          idempotency_key: string
          payment_expires_at?: string | null
          payment_method: Database["public"]["Enums"]["pay_method"]
          payment_status: Database["public"]["Enums"]["pay_status"]
          placed_at?: string | null
          slot_end: string
          slot_start: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          buyer_id?: string | null
          buyer_note?: string | null
          cancel_reason?: string | null
          closed_at?: string | null
          code?: string
          commission_amount?: number
          commission_bps?: number
          cook_earnings?: number
          cook_id?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_address?: Json | null
          delivery_fee?: number
          fulfillment?: Database["public"]["Enums"]["fulfillment"]
          id?: string
          idempotency_key?: string
          payment_expires_at?: string | null
          payment_method?: Database["public"]["Enums"]["pay_method"]
          payment_status?: Database["public"]["Enums"]["pay_status"]
          placed_at?: string | null
          slot_end?: string
          slot_start?: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          cancel_reason: number | null
          cancel_time: string | null
          create_time: string
          id: string
          order_id: string
          perform_time: string | null
          provider: Database["public"]["Enums"]["pay_method"]
          provider_txn_id: string
          raw: Json
          state: string
        }
        Insert: {
          amount: number
          cancel_reason?: number | null
          cancel_time?: string | null
          create_time?: string
          id?: string
          order_id: string
          perform_time?: string | null
          provider: Database["public"]["Enums"]["pay_method"]
          provider_txn_id: string
          raw: Json
          state: string
        }
        Update: {
          amount?: number
          cancel_reason?: number | null
          cancel_time?: string | null
          create_time?: string
          id?: string
          order_id?: string
          perform_time?: string | null
          provider?: Database["public"]["Enums"]["pay_method"]
          provider_txn_id?: string
          raw?: Json
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payouts: {
        Row: {
          amount: number
          cook_id: string | null
          created_at: string
          created_by: string | null
          id: string
          paid_at: string | null
          reference: string | null
          status: string
        }
        Insert: {
          amount: number
          cook_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          paid_at?: string | null
          reference?: string | null
          status?: string
        }
        Update: {
          amount?: number
          cook_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          paid_at?: string | null
          reference?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payouts_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          accept_timeout_minutes: number
          commission_bps: number
          enforce_service_area: boolean
          id: boolean
          max_open_cash_orders: number
          payment_hold_minutes: number
          support_phone: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          accept_timeout_minutes?: number
          commission_bps?: number
          enforce_service_area?: boolean
          id?: boolean
          max_open_cash_orders?: number
          payment_hold_minutes?: number
          support_phone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accept_timeout_minutes?: number
          commission_bps?: number
          enforce_service_area?: boolean
          id?: boolean
          max_open_cash_orders?: number
          payment_hold_minutes?: number
          support_phone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profanity_words: {
        Row: {
          word: string
        }
        Insert: {
          word: string
        }
        Update: {
          word?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_path: string | null
          banned_reason: string | null
          created_at: string
          deletion_requested_at: string | null
          full_name: string | null
          id: string
          is_banned: boolean
          locale: Database["public"]["Enums"]["app_locale"]
          updated_at: string
        }
        Insert: {
          avatar_path?: string | null
          banned_reason?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          full_name?: string | null
          id: string
          is_banned?: boolean
          locale?: Database["public"]["Enums"]["app_locale"]
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          banned_reason?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          full_name?: string | null
          id?: string
          is_banned?: boolean
          locale?: Database["public"]["Enums"]["app_locale"]
          updated_at?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          expo_token: string
          id: string
          platform: string
          updated_at: string
          user_id: string
        }
        Insert: {
          expo_token: string
          id?: string
          platform: string
          updated_at?: string
          user_id: string
        }
        Update: {
          expo_token?: string
          id?: string
          platform?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      refunds: {
        Row: {
          amount: number
          attempts: number
          created_at: string
          done_at: string | null
          id: string
          order_id: string
          payment_id: string | null
          processed_by: string | null
          reason: string
          status: string
        }
        Insert: {
          amount: number
          attempts?: number
          created_at?: string
          done_at?: string | null
          id?: string
          order_id: string
          payment_id?: string | null
          processed_by?: string | null
          reason: string
          status?: string
        }
        Update: {
          amount?: number
          attempts?: number
          created_at?: string
          done_at?: string | null
          id?: string
          order_id?: string
          payment_id?: string | null
          processed_by?: string | null
          reason?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          action_taken: string | null
          created_at: string
          details: string | null
          id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        Insert: {
          action_taken?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        Update: {
          action_taken?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason?: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id?: string
          target_type?: Database["public"]["Enums"]["report_target"]
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      review_photos: {
        Row: {
          id: string
          review_id: string
          storage_path: string
        }
        Insert: {
          id?: string
          review_id: string
          storage_path: string
        }
        Update: {
          id?: string
          review_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_photos_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          buyer_id: string | null
          comment: string | null
          cook_id: string
          created_at: string
          id: string
          is_hidden: boolean
          order_id: string
          rating: number
          reviewer_name: string
        }
        Insert: {
          buyer_id?: string | null
          comment?: string | null
          cook_id: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          order_id: string
          rating: number
          reviewer_name?: string
        }
        Update: {
          buyer_id?: string | null
          comment?: string | null
          cook_id?: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          order_id?: string
          rating?: number
          reviewer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_entries: {
        Row: {
          cook_id: string
          cutoff_hours: number
          dish_id: string
          id: string
          is_active: boolean
          portions: number
          ready_time: string
          weekday: number
        }
        Insert: {
          cook_id: string
          cutoff_hours?: number
          dish_id: string
          id?: string
          is_active?: boolean
          portions: number
          ready_time: string
          weekday: number
        }
        Update: {
          cook_id?: string
          cutoff_hours?: number
          dish_id?: string
          id?: string
          is_active?: boolean
          portions?: number
          ready_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "schedule_entries_cook_id_fkey"
            columns: ["cook_id"]
            isOneToOne: false
            referencedRelation: "cooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_entries_dish_id_cook_id_fkey"
            columns: ["dish_id", "cook_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id", "cook_id"]
          },
        ]
      }
      service_areas: {
        Row: {
          area: unknown
          id: string
          is_active: boolean
          name: string
        }
        Insert: {
          area: unknown
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          area?: unknown
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      sms_send_log: {
        Row: {
          created_at: string
          id: number
          phone_hash: string
        }
        Insert: {
          created_at?: string
          id?: never
          phone_hash: string
        }
        Update: {
          created_at?: string
          id?: never
          phone_hash?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_get_phone: { Args: { p_user: string }; Returns: string }
      admin_open_disputes: {
        Args: never
        Returns: {
          buyer_name: string
          cook_name: string
          created_at: string
          id: string
          opened_by_cook: boolean
          opened_by_name: string
          order_code: string
          order_id: string
          order_status: Database["public"]["Enums"]["order_status"]
          order_total: number
          payment_method: Database["public"]["Enums"]["pay_method"]
          reason: string
        }[]
      }
      admin_open_reports: {
        Args: never
        Returns: {
          created_at: string
          details: string
          id: string
          is_hidden: boolean
          owner_id: string
          owner_name: string
          preview: string
          reason: Database["public"]["Enums"]["report_reason"]
          report_count: number
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }[]
      }
      admin_resolve_dispute: {
        Args: {
          p_dispute: string
          p_resolution: string
          p_status: Database["public"]["Enums"]["dispute_status"]
        }
        Returns: undefined
      }
      admin_resolve_report: {
        Args: { p_action: string; p_note?: string; p_report: string }
        Returns: undefined
      }
      admin_review_cook: {
        Args: { p_approve: boolean; p_cook: string; p_reason?: string }
        Returns: undefined
      }
      admin_set_banned: {
        Args: { p_banned: boolean; p_reason?: string; p_user: string }
        Returns: undefined
      }
      admin_set_cook_verified: {
        Args: { p_cook: string; p_verified: boolean }
        Returns: undefined
      }
      admin_set_review_hidden: {
        Args: { p_hidden: boolean; p_review: string }
        Returns: undefined
      }
      admin_stats: { Args: never; Returns: Json }
      am_i_admin: { Args: never; Returns: boolean }
      claim_push_batch: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          claimed_at: string | null
          created_at: string
          id: number
          kind: string
          payload: Json
          sent_at: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notification_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      close_past_deadline_batches: { Args: never; Returns: number }
      expire_stale_orders: { Args: never; Returns: number }
      generate_scheduled_batches: { Args: { p_days?: number }; Returns: number }
      get_order_contact: { Args: { p_order: string }; Returns: Json }
      mark_messages_read: { Args: { p_order: string }; Returns: number }
      my_earnings: { Args: never; Returns: Json }
      my_unread_counts: {
        Args: never
        Returns: {
          order_id: string
          unread: number
        }[]
      }
      nearby_cooks: {
        Args: { p_lat: number; p_lng: number; p_radius_m?: number }
        Returns: {
          cook_id: string
          display_name: string
          distance_m: number
          is_verified: boolean
          lat: number
          lng: number
          open_batches: number
          photo_path: string
          rating: number
          rating_count: number
        }[]
      }
      nearby_feed: {
        Args: {
          p_category_ids?: number[]
          p_fulfillment?: Database["public"]["Enums"]["fulfillment"]
          p_lat: number
          p_limit?: number
          p_lng: number
          p_max_price?: number
          p_min_rating?: number
          p_offset?: number
          p_radius_m?: number
          p_search?: string
        }
        Returns: {
          allergens: Database["public"]["Enums"]["allergen"][]
          batch_id: string
          can_deliver: boolean
          category_id: number
          cook_id: string
          cook_name: string
          cook_rating: number
          cook_rating_count: number
          cook_verified: boolean
          delivery_fee: number
          dish_id: string
          dish_name: string
          distance_m: number
          offers_delivery: boolean
          offers_pickup: boolean
          order_deadline: string
          photo_path: string
          portion_label: string
          portions_left: number
          portions_total: number
          price: number
          ready_at: string
        }[]
      }
      open_dispute: {
        Args: { p_order: string; p_reason: string }
        Returns: {
          created_at: string
          id: string
          opened_by: string | null
          order_id: string
          reason: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["dispute_status"]
        }
        SetofOptions: {
          from: "*"
          to: "disputes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      place_order: {
        Args: {
          p_address_id: string
          p_fulfillment: Database["public"]["Enums"]["fulfillment"]
          p_idempotency_key: string
          p_items: Json
          p_note: string
          p_payment_method: Database["public"]["Enums"]["pay_method"]
          p_slot_start: string
        }
        Returns: {
          accepted_at: string | null
          buyer_id: string | null
          buyer_note: string | null
          cancel_reason: string | null
          closed_at: string | null
          code: string
          commission_amount: number
          commission_bps: number
          cook_earnings: number
          cook_id: string | null
          created_at: string
          delivered_at: string | null
          delivery_address: Json | null
          delivery_fee: number
          fulfillment: Database["public"]["Enums"]["fulfillment"]
          id: string
          idempotency_key: string
          payment_expires_at: string | null
          payment_method: Database["public"]["Enums"]["pay_method"]
          payment_status: Database["public"]["Enums"]["pay_status"]
          placed_at: string | null
          slot_end: string
          slot_start: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      prepare_account_deletion: { Args: { p_user: string }; Returns: string }
      publish_my_schedule: { Args: never; Returns: number }
      quote_order: {
        Args: {
          p_address_id?: string
          p_fulfillment?: Database["public"]["Enums"]["fulfillment"]
          p_items: Json
        }
        Returns: Json
      }
      register_push_token: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      register_sms_send: {
        Args: { p_per_day?: number; p_per_hour?: number; p_phone_hash: string }
        Returns: boolean
      }
      retry_push_send: { Args: never; Returns: undefined }
      submit_cook_application: {
        Args: {
          p_address_line: string
          p_apartment: string
          p_bio: string
          p_delivery_fee: number
          p_display_name: string
          p_district_id: number
          p_landmark: string
          p_lat: number
          p_lng: number
          p_offers_delivery: boolean
          p_offers_pickup: boolean
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          bio: string | null
          completed_orders: number
          created_at: string
          delivery_fee: number
          delivery_radius_m: number
          display_name: string
          district_id: number
          id: string
          is_on_vacation: boolean
          is_verified: boolean
          offers_delivery: boolean
          offers_pickup: boolean
          photo_path: string | null
          public_lat: number
          public_lng: number
          public_location: unknown
          rating_avg: number
          rating_count: number
          rejection_reason: string | null
          status: Database["public"]["Enums"]["cook_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "cooks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      transition_order: {
        Args: {
          p_order: string
          p_reason?: string
          p_to: Database["public"]["Enums"]["order_status"]
        }
        Returns: {
          accepted_at: string | null
          buyer_id: string | null
          buyer_note: string | null
          cancel_reason: string | null
          closed_at: string | null
          code: string
          commission_amount: number
          commission_bps: number
          cook_earnings: number
          cook_id: string | null
          created_at: string
          delivered_at: string | null
          delivery_address: Json | null
          delivery_fee: number
          fulfillment: Database["public"]["Enums"]["fulfillment"]
          id: string
          idempotency_key: string
          payment_expires_at: string | null
          payment_method: Database["public"]["Enums"]["pay_method"]
          payment_status: Database["public"]["Enums"]["pay_status"]
          placed_at: string | null
          slot_end: string
          slot_start: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      unregister_push_token: { Args: { p_token: string }; Returns: undefined }
      update_cook_address: {
        Args: {
          p_address_line: string
          p_apartment: string
          p_district_id: number
          p_landmark: string
          p_lat: number
          p_lng: number
        }
        Returns: undefined
      }
    }
    Enums: {
      allergen:
        | "gluten"
        | "dairy"
        | "eggs"
        | "nuts"
        | "peanuts"
        | "sesame"
        | "soy"
        | "fish"
        | "shellfish"
        | "mustard"
        | "celery"
        | "sulphites"
      app_locale: "uz" | "ru" | "en"
      batch_status: "open" | "closed" | "cancelled"
      cook_status: "pending" | "approved" | "rejected" | "suspended"
      dispute_status:
        | "open"
        | "resolved_refund"
        | "resolved_no_refund"
        | "closed"
      fulfillment: "pickup" | "delivery"
      ledger_type:
        | "order_earning"
        | "cash_commission"
        | "refund_reversal"
        | "payout"
        | "adjustment"
      order_status:
        | "pending_payment"
        | "placed"
        | "accepted"
        | "cooking"
        | "ready"
        | "on_the_way"
        | "delivered"
        | "rejected"
        | "cancelled"
        | "expired"
      pay_method: "cash" | "click" | "payme"
      pay_status:
        | "unpaid"
        | "pending"
        | "paid"
        | "refund_pending"
        | "refunded"
        | "failed"
      report_reason:
        | "spam"
        | "offensive"
        | "unsafe_food"
        | "fake"
        | "harassment"
        | "other"
      report_status: "open" | "actioned" | "dismissed"
      report_target: "dish" | "review" | "user" | "message"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      allergen: [
        "gluten",
        "dairy",
        "eggs",
        "nuts",
        "peanuts",
        "sesame",
        "soy",
        "fish",
        "shellfish",
        "mustard",
        "celery",
        "sulphites",
      ],
      app_locale: ["uz", "ru", "en"],
      batch_status: ["open", "closed", "cancelled"],
      cook_status: ["pending", "approved", "rejected", "suspended"],
      dispute_status: [
        "open",
        "resolved_refund",
        "resolved_no_refund",
        "closed",
      ],
      fulfillment: ["pickup", "delivery"],
      ledger_type: [
        "order_earning",
        "cash_commission",
        "refund_reversal",
        "payout",
        "adjustment",
      ],
      order_status: [
        "pending_payment",
        "placed",
        "accepted",
        "cooking",
        "ready",
        "on_the_way",
        "delivered",
        "rejected",
        "cancelled",
        "expired",
      ],
      pay_method: ["cash", "click", "payme"],
      pay_status: [
        "unpaid",
        "pending",
        "paid",
        "refund_pending",
        "refunded",
        "failed",
      ],
      report_reason: [
        "spam",
        "offensive",
        "unsafe_food",
        "fake",
        "harassment",
        "other",
      ],
      report_status: ["open", "actioned", "dismissed"],
      report_target: ["dish", "review", "user", "message"],
    },
  },
} as const
