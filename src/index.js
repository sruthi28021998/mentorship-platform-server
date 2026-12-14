require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const supabase = require('./config/supabase');
const { requireAuth } = require('./middleware/auth');
const sessionRoutes = require('./routes/sessions');
const registerSockets = require('./sockets');
const endSession = require('./services/endSession');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));
app.get('/api/me', requireAuth, (req, res) => res.json(req.user));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL } });

app.use('/api/sessions', sessionRoutes(io));
registerSockets(io);

// Session timeout: end any unfinished session older than 3 hours (checked every 10 minutes)
setInterval(async () => {
  const cutoff = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from('sessions')
    .select('id')
    .neq('status', 'ended')
    .lt('created_at', cutoff);
  for (const s of data || []) await endSession(io, s.id);
}, 10 * 60 * 1000);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));