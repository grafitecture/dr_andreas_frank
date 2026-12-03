// Vercel Serverless Function: liefert die offenen Stellen der Kanzlei aus dem Bewerberportal heyrecruit.
// Quelle ist die öffentliche Stellenliste https://drfrank-steuer.heyrecruit.de/?page=jobs – dort steht zu
// jeder Stelle ein JSON-Objekt (Titel, Untertitel, Beschäftigungsart, Ort, Anzeigentext). Kein API-Schlüssel,
// keine Daten von Besucherinnen und Besuchern: Die Funktion ruft nur diese eine Seite ab.
// Antwort wird bei Vercel 30 Minuten zwischengespeichert (danach bis zu 1 Tag „stale“, während neu geladen wird).
// Beworben wird auf unserer eigenen Seite /bewerbung (api/bewerbung.js); heyrecruit bleibt das Bewerbermanagement.

const SOURCE = 'https://drfrank-steuer.heyrecruit.de';
const LIST_URL = SOURCE + '/?page=jobs';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => String(s || '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => (n.toLowerCase() in ENTITIES ? ENTITIES[n.toLowerCase()] : m));
const text = (html) => decode(String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

// Anzeigentext (HTML von heyrecruit) in Abschnitte zerlegen: Überschrift, Absätze, Listenpunkte – nur Text, kein HTML.
function sections(html) {
  const parts = String(html || '').split(/<h2[^>]*>/i).slice(1);
  return parts.map((part) => {
    const [head, ...rest] = part.split(/<\/h2>/i);
    const body = rest.join(' ');
    const items = [...body.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => text(m[1])).filter(Boolean);
    const paras = [...body.replace(/<ul[\s\S]*?<\/ul>/gi, '').matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .flatMap((m) => m[1].split(/(?:<br\s*\/?>\s*){2,}/i)).map(text).filter(Boolean);
    return { title: text(head), text: paras, items };
  }).filter((s) => s.title);
}

function parseJobs(html) {
  const seen = new Map();
  for (const m of html.matchAll(/jobClickEventListener\((\{[\s\S]*?\})\)"/g)) {
    let job;
    try { job = JSON.parse(decode(m[1])); } catch { continue; }
    if (!job || !job.id || seen.has(job.id)) continue;
    const str = (job.job_strings || []).find((s) => s.language_id === 1) || (job.job_strings || [])[0] || {};
    const loc = ((job.company_location_jobs || []).find((l) => l.active !== false) || {});
    const place = loc.company_location || {};
    const url = `${SOURCE}/?page=job&id=${job.id}&location=${loc.company_location_id || place.id || ''}`;
    seen.set(job.id, {
      id: job.id,
      order: job.order ?? 999,
      title: text(str.title),
      subtitle: text(str.subtitle),
      employment: text(str.employment),
      city: text(place.city) || 'Mannheim',
      locationId: loc.company_location_id || place.id || null,
      updated: job.last_modification || null,
      url,
      applyUrl: url + '#job-form-wrapper',
      // Einleitung (Kanzleiname, Arbeitgebertext) steht schon auf der Karriereseite – nur die stellenbezogenen Abschnitte
      sections: sections(str.description).filter((s) => /aufgabe|profil|vorteil|bieten|erwarte/i.test(s.title)),
    });
  }
  return [...seen.values()].sort((a, b) => a.order - b.order).map(({ order, ...j }) => j);
}

// Lädt die aktuelle Stellenliste von heyrecruit (auch von api/bewerbung.js genutzt).
async function loadJobs() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(LIST_URL, { signal: ctrl.signal, headers: { 'user-agent': 'drfrank-steuer.de Karriereseite', accept: 'text/html' } });
    if (!r.ok) throw new Error('heyrecruit antwortet mit HTTP ' + r.status);
    return parseJobs(await r.text());
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ ok: false, error: 'Nur GET erlaubt.' });
  }
  try {
    const jobs = await loadJobs();
    res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400');
    return res.status(200).json({ ok: true, source: LIST_URL, fetched: new Date().toISOString(), jobs });
  } catch (err) {
    console.error('[jobs]', err && err.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ ok: false, source: LIST_URL, jobs: [] });
  }
};

module.exports.parseJobs = parseJobs;
module.exports.loadJobs = loadJobs;
module.exports.SOURCE = SOURCE;
