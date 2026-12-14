const supabase = require('../config/supabase');
const { getUserFromToken } = require('../middleware/auth');
const codeStore = require('./codeStore');

const DEFAULT_CODE = '// Start coding together...\n';

const systemMsg = (content) => ({
  id: `sys-${Date.now()}-${Math.random()}`,
  sender_id: null,
  sender_name: 'System',
  content,
  created_at: new Date().toISOString(),
  system: true,
});

module.exports = (io) => {
  // JWT check for every socket connection
  io.use(async (socket, next) => {
    const user = await getUserFromToken(socket.handshake.auth?.token);
    if (!user) return next(new Error('Unauthorized'));
    socket.data.user = user;
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    const room = () => socket.data.sessionId;

    socket.on('join-session', async ({ sessionId } = {}, ack = () => {}) => {
      const { data: s } = await supabase.from('sessions').select('*').eq('id', sessionId).single();
      if (!s) return ack({ ok: false, error: 'Session not found' });
      if (s.status === 'ended') return ack({ ok: false, error: 'Session has ended' });
      if (s.mentor_id !== user.id && s.student_id !== user.id)
        return ack({ ok: false, error: 'Not authorized for this session' });

      socket.join(sessionId);
      socket.data.sessionId = sessionId;
      if (!codeStore.has(sessionId))
        codeStore.set(sessionId, { code: DEFAULT_CODE, language: s.language });

      socket.to(sessionId).emit('chat-message', systemMsg(`${user.full_name} joined`));
      ack({ ok: true });
    });

    // ---- Code sync (last-write-wins) ----
    socket.on('request-code', () => {
      if (room() && codeStore.has(room())) socket.emit('code-init', codeStore.get(room()));
    });

    socket.on('code-change', ({ code } = {}) => {
      const state = room() && codeStore.get(room());
      if (!state || typeof code !== 'string' || code.length > 200000) return;
      state.code = code;
      socket.to(room()).emit('code-update', { code });
    });

    socket.on('language-change', ({ language } = {}) => {
      const state = room() && codeStore.get(room());
      if (!state || typeof language !== 'string') return;
      state.language = language;
      socket.to(room()).emit('language-update', { language });
    });

    // ---- Chat ----
    socket.on('chat-message', async ({ content } = {}) => {
      if (!room() || typeof content !== 'string') return;
      const text = content.trim().slice(0, 2000);
      if (!text) return;
      const { data, error } = await supabase
        .from('messages')
        .insert({ session_id: room(), sender_id: user.id, content: text })
        .select('id, sender_id, content, created_at')
        .single();
      if (error) return;
      io.to(room()).emit('chat-message', { ...data, sender_name: user.full_name });
    });

    // ---- WebRTC signaling (SDP + ICE candidates) ----
    socket.on('video-ready', () => room() && socket.to(room()).emit('peer-joined'));
    socket.on('webrtc-offer', (offer) => room() && socket.to(room()).emit('webrtc-offer', offer));
    socket.on('webrtc-answer', (answer) => room() && socket.to(room()).emit('webrtc-answer', answer));
    socket.on('webrtc-ice', (candidate) => room() && socket.to(room()).emit('webrtc-ice', candidate));

    socket.on('disconnect', () => {
      if (!room()) return;
      socket.to(room()).emit('peer-left');
      socket.to(room()).emit('chat-message', systemMsg(`${user.full_name} left`));
    });
  });
};