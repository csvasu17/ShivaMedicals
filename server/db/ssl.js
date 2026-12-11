const fs = require('fs');
const path = require('path');

// Supabase signs its Postgres certificates with its own root CA, which is not in Node's
// default trust store. Download it from Supabase Dashboard -> Project Settings -> Database
// -> SSL Configuration -> "Download certificate", and save it at DEFAULT_CA_PATH
// (or point DB_SSL_CA_PATH at it). It is a public certificate, safe to commit.
const DEFAULT_CA_PATH = path.join(__dirname, '..', 'certs', 'supabase-ca.crt');

function buildSslConfig() {
    const explicitPath = process.env.DB_SSL_CA_PATH;
    const caPath = explicitPath || DEFAULT_CA_PATH;

    if (fs.existsSync(caPath)) {
        return { ca: fs.readFileSync(caPath, 'utf8'), rejectUnauthorized: true };
    }
    if (explicitPath) {
        throw new Error(`DB_SSL_CA_PATH is set but no certificate was found at ${explicitPath}`);
    }

    console.warn(
        '[db] WARNING: database TLS certificate is NOT being verified (connection is encrypted but ' +
        `open to impersonation). Save the Supabase CA certificate to ${caPath} to enable verification.`
    );
    return { rejectUnauthorized: false };
}

module.exports = { buildSslConfig };
