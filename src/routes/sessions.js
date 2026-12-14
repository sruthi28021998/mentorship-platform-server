const express = require('express');
const supabase = require('../config/supabase');
const { requireAuth, requireRole } = require('../middleware/auth');
const endSession = require('../services/endSession');

module.exports = (io) => {
  const router = express.Router();
  router.use(requireAuth);

  const loadSession = async (req, res, next) => {
    const { data } = await supabase.from('sessions').select('*').eq('id', req.params.id).single();
    if (!data) return res.status(404).json({ error: 'Session not found' });
    req.sess = data;
    next();
  };
  const isParticipant = (req) =>
    req.sess.mentor_id === req.user.id || req.sess.student_id === req.user.id;

  // Create (mentor)
  router.post('/', requireRole('mentor'), async (req, res) => {
    const { title, language } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: 'Title is required' });
    const { data, error } = await supabase
      .from('sessions')
      .insert({ mentor_id: req.user.id, title: title.trim(), language: language || 'javascript' })
      .select()
      .single();
    if (error) return res.status(500).json({ error: error.message });
    res.status(201).json(data);
  });

  // List my sessions (active session tracking via status)
  router.get('/', async (req, res) => {
    const col = req.user.role === 'mentor' ? 'mentor_id' : 'student_id';
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq(col, req.user.id)
      .order('created_at', { ascending: false });
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
  });

  router.get('/:id', loadSession, (req, res) => {
    if (!isParticipant(req)) return res.status(403).json({ error: 'Not authorized' });
    res.json(req.sess);
  });

  // Join via link (student)
  router.post('/:id/join', requireRole('student'), loadSession, async (req, res) => {
    const s = req.sess;
    if (s.status === 'ended') return res.status(410).json({ error: 'Session has ended' });
    if (s.student_id && s.student_id !== req.user.id)
      return res.status(403).json({ error: 'This session already has a student' });
    if (!s.student_id) {
      const { data, error } = await supabase
        .from('sessions')
        .update({ student_id: req.user.id })
        .eq('id', s.id)
        .select()
        .single();
      if (error) return res.status(500).json({ error: error.message });
      return res.json(data);
    }
    res.json(s);
  });

  // Start (mentor)
  router.post('/:id/start', requireRole('mentor'), loadSession, async (req, res) => {
    if (req.sess.mentor_id !== req.user.id) return res.status(403).json({ error: 'Not your session' });
    if (req.sess.status === 'ended') return res.status(410).json({ error: 'Session has ended' });
    const { data, error } = await supabase
      .from('sessions')
      .update({ status: 'active', started_at: new Date().toISOString() })
      .eq('id', req.sess.id)
      .select()
      .single();
    if (error) return res.status(500).json({ error: error.message });
    io.to(req.sess.id).emit('session-status', { status: 'active' });
    res.json(data);
  });

    // Chat history
  router.get('/:id/messages', loadSession, async (req, res) => {
    if (!isParticipant(req)) return res.status(403).json({ error: 'Not authorized' });
    const { data, error } = await supabase
      .from('messages')
      .select('id, sender_id, content, created_at, profiles(full_name)')
      .eq('session_id', req.sess.id)
      .order('created_at');
    if (error) return res.status(500).json({ error: error.message });
    res.json(data.map(({ profiles, ...m }) => ({ ...m, sender_name: profiles?.full_name || 'User' })));
  });

  // End (mentor)
  router.post('/:id/end', requireRole('mentor'), loadSession, async (req, res) => {
    if (req.sess.mentor_id !== req.user.id) return res.status(403).json({ error: 'Not your session' });
    const data = await endSession(io, req.sess.id);
    res.json(data || req.sess);
  });

  return router;
};