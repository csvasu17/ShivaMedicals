const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { signToken } = require('../middleware/auth');

const BCRYPT_ROUNDS = 12;
// Used when the username doesn't exist so response time doesn't reveal valid usernames.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-not-a-real-password', BCRYPT_ROUNDS);

function constantTimeEquals(a, b) {
    const bufA = Buffer.from(String(a));
    const bufB = Buffer.from(String(b));
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

exports.hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_ROUNDS);

exports.adminLogin = async (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }

    try {
        const result = await db.query(
            'SELECT id, username, password, role, doctor_id, is_active FROM users WHERE username = $1',
            [username]
        );
        const user = result.rows[0];

        if (!user) {
            await bcrypt.compare(password, DUMMY_HASH);
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        let isValid = false;
        if (user.password.startsWith('$2')) {
            isValid = await bcrypt.compare(password, user.password);
        } else if (constantTimeEquals(password, user.password)) {
            // Legacy plaintext password: accept once, then upgrade it to a bcrypt hash.
            isValid = true;
            const upgraded = await exports.hashPassword(password);
            await db.query('UPDATE users SET password = $1 WHERE id = $2', [upgraded, user.id]);
        }

        if (!isValid || user.is_active === false) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        res.json({
            token: signToken(user),
            user: {
                id: user.id,
                username: user.username,
                role: user.role,
                doctor_id: user.doctor_id
            }
        });
    } catch (err) {
        console.error('Login error:', err.code, err.message);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Patient OTP login is not implemented (no SMS provider wired up, and the client does not use it).
// These previously accepted a hardcoded OTP for any phone number, so they are disabled.
exports.sendOtp = (req, res) => {
    res.status(501).json({ error: 'OTP login is not available' });
};

exports.verifyOtp = (req, res) => {
    res.status(501).json({ error: 'OTP login is not available' });
};

exports.getMe = async (req, res) => {
    try {
        const result = await db.query(
            'SELECT id, name, username, role, doctor_id FROM users WHERE id = $1 AND is_active = true',
            [req.user.sub]
        );
        if (result.rows.length === 0) return res.status(401).json({ error: 'Unauthorized' });
        res.json({ user: result.rows[0] });
    } catch (err) {
        console.error('getMe error:', err.code, err.message);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.updateLastActive = async (req, res) => {
    try {
        await db.query('UPDATE users SET last_active_at = NOW() WHERE id = $1', [req.user.sub]);
        res.json({ success: true });
    } catch (err) {
        console.error('Error updating activity:', err.code, err.message);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.clearLastActive = async (req, res) => {
    try {
        await db.query('UPDATE users SET last_active_at = NULL WHERE id = $1', [req.user.sub]);
        res.json({ success: true });
    } catch (err) {
        console.error('Error clearing activity:', err.code, err.message);
        res.status(500).json({ error: 'Internal server error' });
    }
};
