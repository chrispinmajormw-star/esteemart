import { supabase } from '../lib/supabase';

/**
 * Sends a post (from the "posts" table) to your Facebook Page.
 * The actual Facebook call happens in the Supabase Edge Function "facebook-post",
 * so your secret Facebook token never appears in the website code.
 */
export async function postToFacebook(postId: string): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured');
  const { data, error } = await supabase.functions.invoke('facebook-post', { body: { post_id: postId } });
  if (error) {
    // Try to read the helpful message returned by the function
    let detail = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        const body = await ctx.json();
        if (body?.error) detail = body.error;
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (data?.error) throw new Error(data.error);
  return data?.facebook_post_id as string;
}
