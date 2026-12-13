import { admin, asUser } from './clients';
import { complete, embedOne, HttpError, loadAi } from './ai';

export async function testAi(jwt: string, orgId: string) {
  // RLS only lets organization admins read ai_settings, so this doubles as the permission check
  const { data } = await asUser(jwt).from('ai_settings').select('org_id').eq('org_id', orgId).single();
  if (!data) throw new HttpError(403, 'Only organization admins can test AI settings.');
  let status = 'ok', detail = '';
  try {
    const ai = await loadAi(orgId);
    await embedOne(ai, 'connection test');
    detail = (await complete(ai, [{ role: 'user', content: 'Reply with the single word OK.' }])).text.slice(0, 80);
  } catch (e) { status = 'failed'; detail = e instanceof HttpError ? e.message : 'Unexpected error while contacting the AI provider.'; }
  await admin.from('ai_settings').update({ connection_status: status }).eq('org_id', orgId);
  return { status, detail };
}
