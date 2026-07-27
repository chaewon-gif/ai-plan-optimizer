import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type SupabaseBrowserConfig = Readonly<{
  url: string;
  anonKey: string;
}>;

let browserClient: SupabaseClient | null = null;
let browserClientConfigKey: string | null = null;

export function getSupabaseBrowserClient(
  config: SupabaseBrowserConfig | null,
) {
  if (typeof window === "undefined" || !config?.url || !config.anonKey) {
    return null;
  }

  const configKey = `${config.url}\n${config.anonKey}`;
  if (browserClient && browserClientConfigKey === configKey) {
    return browserClient;
  }

  browserClient = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  browserClientConfigKey = configKey;

  return browserClient;
}
