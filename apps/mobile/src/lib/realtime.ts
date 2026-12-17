/**
 * Supabase Realtime returns the EXISTING channel when a name is reused, and adding
 * listeners to an already-subscribed channel throws ("cannot add postgres_changes
 * callbacks ... after subscribe()"). Two screens watching the same order (the order
 * page and its chat on top of it) would therefore crash.
 * So every subscription gets its own unique channel name.
 */
export function uniqueChannelName(base: string): string {
  return `${base}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
