import { createClient } from "@supabase/supabase-js";

export interface CapstoneLatest {
  probe: Record<string, any>;
  answer: Record<string, any>;
  candidates: any[];
}

function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function saveLatest(
  probe: CapstoneLatest["probe"],
  answer: CapstoneLatest["answer"],
  candidates: any[]
): Promise<void> {
  const client = supabase();
  if (!client) {
    throw new Error("Supabase env vars not set.");
  }
  const { error } = await client.from("capstone_latest").upsert({
    key: "latest",
    probe,
    answer,
    candidates,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`Could not save the latest capstone: ${error.message}`);
  }
}

export async function loadLatest(): Promise<CapstoneLatest | null> {
  const client = supabase();
  if (!client) return null;
  const { data, error } = await client
    .from("capstone_latest")
    .select("probe, answer, candidates")
    .eq("key", "latest")
    .maybeSingle();
  if (error || !data) return null;
  return data as CapstoneLatest;
}
