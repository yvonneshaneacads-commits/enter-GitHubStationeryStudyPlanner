import { supabase } from "@/integrations/supabase/client";
import type { VaultSealed } from "./vault-crypto.ts";

export * from "./vault-crypto.ts";

export interface VaultRow {
  user_id: string;
  version: number;
  kdf: string;
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  entry_count: number;
  created_at: string;
  updated_at: string;
}

export async function loadVaultRow(userId: string): Promise<{ row: VaultRow | null; error?: string }> {
  const { data, error } = await supabase.from("credential_vaults").select("*").eq("user_id", userId).maybeSingle();
  if (error) return { row: null, error: "Could not load the password bank. " + error.message };
  return { row: (data as VaultRow | null) ?? null };
}

export async function saveVaultRow(
  userId: string,
  sealed: VaultSealed,
): Promise<{ row: VaultRow | null; error?: string }> {
  const { data, error } = await supabase
    .from("credential_vaults")
    .upsert(
      {
        user_id: userId,
        version: sealed.version,
        kdf: sealed.kdf,
        iterations: sealed.iterations,
        salt: sealed.salt,
        iv: sealed.iv,
        ciphertext: sealed.ciphertext,
        entry_count: sealed.entryCount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .maybeSingle();
  if (error) return { row: null, error: "Could not save the password bank. " + error.message };
  return { row: (data as VaultRow | null) ?? null };
}
