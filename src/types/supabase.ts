export type GearItem = {
  id: number;
  name: string;
  quality?: string | null;
  item_level?: number | null;
  slot?: string | null;
  required_level?: number | null;
  class_restrictions?: string[] | null;
  stats?: Record<string, any> | null;
  source_type?: string | null;
  source_name?: string | null;
  zone?: string | null;
  created_at?: string | null;
  armor_type?: string | null;
  image_url?: string | null;
};
