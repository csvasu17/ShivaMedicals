const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set (at least 32 characters) in the server environment');
}

const JWT_ALGORITHM = 'HS256';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

// Role groups used by the routers
const ROLES = {
    ADMIN: ['admin', 'superadmin'],
    FRONT_DESK: ['admin', 'superadmin', 'staff', 'receptionist'],
    ANY_STAFF: ['admin', 'superadmin', 'staff', 'receptionist', 'doctor'],
};

function signToken(user) {
    return jwt.sign(
        { sub: user.id, role: user.role, doctor_id: user.doctor_id || null },
        JWT_SECRET,
        { algorithm: JWT_ALGORITHM, expiresIn: JWT_EXPIRES_IN }
    );
}

function readBearer(req) {
    const header = req.headers.authorization || '';
    return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

function verify(token) {
    return jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
}

// Rejects the request unless it carries a valid, unexpired token.
function requireAuth(req, res, next) {
    const token = readBearer(req);
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    try {
        req.user = verify(token);
        next();
    } catch {
        res.status(401).json({ error: 'Unauthorized' });
    }
}

// Populates req.user when a valid token is present, but never rejects.
// For public endpoints that behave differently for staff.
function optionalAuth(req, res, next) {
    const token = readBearer(req);
    if (token) {
        try { req.user = verify(token); } catch { /* treat as anonymous */ }
    }
    next();
}

function requireRole(allowed) {
    return (req, res, next) =>
        req.user && allowed.includes(req.user.role)
            ? next()
            : res.status(403).json({ error: 'Forbidden' });
}

module.exports = { ROLES, signToken, requireAuth, optionalAuth, requireRole };
