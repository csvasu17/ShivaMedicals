// Centralised error logging/response so internal details (SQL, constraint names,
// and the patient values Postgres embeds in err.detail) never reach clients or logs.

// Postgres "bad input" errors (malformed uuid/date/number) are client mistakes, not server faults.
const CLIENT_INPUT_ERROR_CODES = new Set(['22P02', '22007', '22008', '22003', '23502']);

function logError(context, err) {
    // Deliberately omit err.detail / err.where / err.parameters: they can contain patient data.
    const code = err && err.code ? ` code=${err.code}` : '';
    const message = err && err.message ? err.message : String(err);
    console.error(`[${context}]${code} ${message}`);
}

function sendServerError(res, err, context = 'request') {
    logError(context, err);
    if (res.headersSent) return;
    if (err && CLIENT_INPUT_ERROR_CODES.has(err.code)) {
        return res.status(400).json({ error: 'Invalid input' });
    }
    res.status(500).json({ error: 'Internal server error' });
}

module.exports = { logError, sendServerError };
