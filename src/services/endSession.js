const supabase = require('../config/supabase');
const codeStore = require('../sockets/codeStore');

module.exports = async function endSession(io, sessionId) {
  const state = codeStore.get(sessionId);
  if (state) {
    await supabase
      .from('code_snapshots')
      .insert({ session_id: sessionId, code: state.code, language: state.language });
  }
  const { data } = await supabase
    .from('sessions')
    .update({ status: 'ended', ended_at: new Date().toISOString() })
    .eq('id', sessionId)
    .neq('status', 'ended')
    .select()
    .single();
  codeStore.delete(sessionId);
  io.to(sessionId).emit('session-status', { status: 'ended' });
  return data;
};