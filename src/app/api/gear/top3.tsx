import { supabase } from "../../lib/supabaseClient";

export default async function handler(req,res){
  const { className, level, specMode } = req.body;

  const { data, error } = await supabase.rpc("get_top3_gear", {
    class_name: className,
    player_level: level,
    spec_mode: specMode
  });

  if(error) return res.status(500).json({ error: error.message });
  res.status(200).json(data);
}