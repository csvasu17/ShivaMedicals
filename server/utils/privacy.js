// Helpers for limiting patient data exposed on public (unauthenticated) endpoints.

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

// Split into user-perceived characters so Tamil (and other combining scripts) mask cleanly.
function graphemes(str) {
    return segmenter ? Array.from(segmenter.segment(str), (s) => s.segment) : Array.from(str);
}

// "Rajesh Kumar" -> "Ra**** K."  — enough for a patient to recognise themselves on the
// waiting-room board, not enough for a passer-by (or API scraper) to identify them.
function maskName(name) {
    if (!name) return null;
    const words = String(name).trim().split(/\s+/).filter(Boolean);
    return words.map((word, i) => {
        const chars = graphemes(word);
        if (i === 0) {
            const visible = chars.length <= 2 ? 1 : 2;
            const hidden = Math.min(Math.max(chars.length - visible, 0), 4);
            return chars.slice(0, visible).join('') + '*'.repeat(hidden);
        }
        return `${chars[0]}.`;
    }).join(' ');
}

// Normalise a phone number to its last 10 digits (drops +91, spaces, dashes).
function normalizePhone(phone) {
    return String(phone || '').replace(/\D/g, '').slice(-10);
}

module.exports = { maskName, normalizePhone };
