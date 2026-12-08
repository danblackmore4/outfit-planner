// The shape of the database, for TypeScript. With it, a typo in a column name
// or a wrong value type is caught before the code runs.
//
// Written by hand to match supabase/migrations. Once the Supabase CLI is set up,
// `supabase gen types typescript --linked > src/lib/supabase/database.types.ts`
// generates the same thing from the live database.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type WardrobeList = "owned" | "wishlist";
import type { Category } from "@/lib/clothing/garments";

export type WardrobeCategory = Category;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string | null;
          display_name: string | null;
          bio: string | null;
          created_at: string;
        };
        Insert: never; // Created by a database trigger on sign-up.
        Update: {
          username?: string | null;
          display_name?: string | null;
          bio?: string | null;
        };
        Relationships: [];
      };
      profile_private: {
        Row: { id: string; birth_date: string | null };
        Insert: never;
        Update: { birth_date?: string | null };
        Relationships: [];
      };
      wardrobe_items: {
        Row: {
          id: string;
          owner_id: string;
          list: WardrobeList;
          name: string;
          category: WardrobeCategory;
          brand: string | null;
          price_minor: number | null;
          currency: string;
          product_url: string | null;
          image_path: string;
          image_width: number;
          image_height: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          list?: WardrobeList;
          name: string;
          category: WardrobeCategory;
          brand?: string | null;
          price_minor?: number | null;
          currency?: string;
          product_url?: string | null;
          image_path: string;
          image_width: number;
          image_height: number;
        };
        Update: {
          list?: WardrobeList;
          name?: string;
          category?: WardrobeCategory;
          brand?: string | null;
          price_minor?: number | null;
          currency?: string;
          product_url?: string | null;
          image_path?: string;
          image_width?: number;
          image_height?: number;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      username_available: { Args: { name: string }; Returns: boolean };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
