import { FunctionsHttpError } from '@supabase/supabase-js';

import { track } from '../../lib/analytics';
import { supabase } from '../../lib/supabase';

export type DeletionResult = 'deleted' | 'queued';

/**
 * Asks the server to delete the signed-in user's account (edge function
 * `delete-account`). The server re-checks who is calling; the app can't
 * delete anyone else.
 */
export async function deleteMyAccount(): Promise<DeletionResult> {
  const { data, error } = await supabase.functions.invoke<{ status: DeletionResult }>('delete-account', {
    method: 'POST',
  });

  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = (await error.context.json().catch(() => null)) as { error?: string } | null;
      if (body?.error === 'active_orders') throw new Error('errors.delete_active_orders');
    }
    throw error;
  }
  if (!data) throw new Error('errors.generic');
  track('account_deleted', { result: data.status });
  return data.status;
}
