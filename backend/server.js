const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5001);
const CLIENT_URL = process.env.CLIENT_URL || '*';
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'Muhammed@#111';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: CLIENT_URL !== '*',
  })
);
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'thanafus-7.0-mern-api',
    supabase: supabase ? 'connected' : 'pending',
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const uname = String(username || '').trim();
  const pass = String(password || '');
  if (!uname) return res.status(400).json({ success: false, message: 'Username is required' });
  if (uname === ADMIN_USER && pass !== ADMIN_PASS) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
  return res.json({
    success: true,
    user: { id: 1, username: uname, displayName: uname, role: uname === 'admin' ? 'admin' : 'leader' },
  });
});

app.get('/api/fest/overview', async (req, res) => {
  if (supabase) {
    const [{ data: colleges }, { data: events }] = await Promise.all([
      supabase.from('colleges').select('*').order('number'),
      supabase.from('events').select('*').order('id'),
    ]);
    return res.json({ success: true, source: 'supabase', colleges: colleges || [], events: events || [] });
  }
  return res.json({
    success: true,
    source: 'pending-supabase',
    fest: { name: 'THANAFUS 7.0', tagline: 'Unlimited Data : 1G Support' },
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`THANAFUS 7.0 Express backend running on port ${PORT}`);
  });
}

module.exports = app;
