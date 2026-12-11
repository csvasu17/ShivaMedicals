const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

// Global Error Handlers
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});


const authRoutes = require('./routes/authRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const adminRoutes = require('./routes/adminRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const fetch = require('node-fetch');
const { rateLimit } = require('./middleware/rateLimit');
const { logError, sendServerError } = require('./utils/errors');

const app = express();

// Behind a reverse proxy / PaaS load balancer, set TRUST_PROXY (e.g. "1") so req.ip
// is the real client IP; otherwise login rate limiting would key every user to the proxy's IP.
if (process.env.TRUST_PROXY) {
    const hops = Number(process.env.TRUST_PROXY);
    app.set('trust proxy', Number.isNaN(hops) ? process.env.TRUST_PROXY : hops);
}

// Configure CORS
app.use(cors({
    origin: [
    'https://shivamedicals.in',
    'https://www.shivamedicals.in',
    'https://shiva-medicals.vercel.app',
    'http://localhost:5173',
    'http://localhost:6002'
    ],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
}));

app.disable('x-powered-by');

// Baseline security headers (the API only serves JSON and TTS audio).
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); // TTS audio is loaded by the web app
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
});

app.use(express.json({ limit: '100kb' }));

// Health check
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// TTS proxy – avoids CORS on Tizen TV, mobile, and desktop browsers.
// Locked down so it can't be used as a general-purpose open proxy.
const TTS_LANGS = new Set(['ta', 'en']);
const TTS_MAX_LENGTH = 200;
const ttsLimiter = rateLimit({ windowMs: 60 * 1000, max: 60 });

app.get('/api/tts', ttsLimiter, async (req, res) => {
    const { text, lang = 'ta' } = req.query;
    if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'text required' });
    if (text.length > TTS_MAX_LENGTH) return res.status(400).json({ error: 'text too long' });
    if (!TTS_LANGS.has(lang)) return res.status(400).json({ error: 'unsupported language' });
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(lang)}&client=tw-ob&q=${encodeURIComponent(text)}`;
    try {
        const upstream = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        if (!upstream.ok) return res.status(502).json({ error: 'TTS upstream error' });
        res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        upstream.body.pipe(res);
    } catch (err) {
        logError('tts', err);
        res.status(502).json({ error: 'TTS proxy failed' });
    }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api', bookingRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/attendance', attendanceRoutes);

// Last-resort error handler: malformed JSON bodies and anything a handler threw.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Malformed JSON body' });
    }
    if (err && err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Request body too large' });
    }
    sendServerError(res, err, `${req.method} ${req.path}`);
});

const PORT = process.env.PORT || 6001;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Node Environment: ${process.env.NODE_ENV || 'development'}`);
});

