// Vercel Serverless Function: nimmt Bewerbungen von der eigenen Bewerberseite /bewerbung entgegen.
//
// Weg 1 (bevorzugt) – heyrecruit, das Bewerbermanagement der Kanzlei, über die offizielle REST-API
//   (https://app.heyrecruit.de/api/v2, Doku: Postman „Heyrecruit REST API“, PHP-SDK github.com/Heyrecruit/php-sdk).
//   Die Bewerbung landet mit allen Dateien direkt in heyrecruit – wie bei einer Bewerbung auf drfrank-steuer.heyrecruit.de.
//   Umgebungsvariablen in Vercel:
//     HEYRECRUIT_CLIENT_ID       Client-ID der REST-App (= company_id, hier 5097)
//     HEYRECRUIT_CLIENT_SECRET   Client-Secret, beginnt mit „SCOPE!“ (heyrecruit → Einstellungen → Integration → REST-API)
//     HEYRECRUIT_COMPANY_ID      optional, Standard 5097
//     HEYRECRUIT_INITIATIV_JOB   optional: ID einer Stelle „Initiativbewerbung“ in heyrecruit (sonst gehen Initiativbewerbungen per E-Mail)
//   Mit diesen Daten liest die Seite auch den hochgeladenen Lebenslauf aus und füllt das Formular vor (heyrecruit cv/extract).
//
// Weg 2 – E-Mail über Resend (wie das Kontaktformular), wenn heyrecruit nicht eingerichtet ist oder nicht antwortet:
//     RESEND_API_KEY, CONTACT_FROM und BEWERBUNG_TO (sonst CONTACT_TO). Die Dateien hängen an der E-Mail;
//     die Bewerberin bzw. der Bewerber bekommt eine kurze Eingangsbestätigung (abschaltbar mit BEWERBUNG_BESTAETIGUNG=0).
//
// Ist keiner der beiden Wege eingerichtet, antwortet die Funktion mit 503 und die Seite bietet heyrecruit, WhatsApp und E-Mail an.
// GET /api/bewerbung liefert nur, welcher Weg bereitsteht – keine Daten.

const { loadJobs } = require('./jobs.js');

const HEY_API = (process.env.HEYRECRUIT_API || 'https://app.heyrecruit.de/api/v2').replace(/\/+$/, '');
const COMPANY_ID = Number(process.env.HEYRECRUIT_COMPANY_ID || 5097);
const PAGE_URL = 'https://drfrank-steuer.de/bewerbung';

const MAX_FILES = 5;
const MAX_TOTAL_BYTES = 3 * 1024 * 1024;   // Vercel nimmt höchstens 4,5 MB pro Anfrage an – Base64 macht Dateien ein Drittel größer
const TYPES = { cv: 'Lebenslauf', certificate: 'Zeugnis/Bescheinigung', covering_letter: 'Anschreiben', other: 'Sonstiges' };
const GENDERS = ['Herr', 'Frau', 'Keine Angabe'];

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const isMail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

// ---------- Konfiguration ----------
const heyReady = () => !!(process.env.HEYRECRUIT_CLIENT_ID && process.env.HEYRECRUIT_CLIENT_SECRET);
const mailTo = () => process.env.BEWERBUNG_TO || process.env.CONTACT_TO;
const mailReady = () => !!(process.env.RESEND_API_KEY && process.env.CONTACT_FROM && mailTo());

// ---------- Dateien prüfen (Endung und tatsächlicher Inhalt) ----------
function sniff(buf) {
  const hex = buf.subarray(0, 12).toString('hex');
  if (hex.startsWith('25504446')) return { mime: 'application/pdf', ext: ['pdf'] };
  if (hex.startsWith('504b0304')) return { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: ['docx'] };
  if (hex.startsWith('d0cf11e0a1b11ae1')) return { mime: 'application/msword', ext: ['doc'] };
  if (hex.startsWith('ffd8ff')) return { mime: 'image/jpeg', ext: ['jpg', 'jpeg'] };
  if (hex.startsWith('89504e47')) return { mime: 'image/png', ext: ['png'] };
  if (hex.startsWith('52494646') && buf.subarray(8, 12).toString() === 'WEBP') return { mime: 'image/webp', ext: ['webp'] };
  return null;
}

function checkFiles(list) {
  const files = [];
  let total = 0;
  for (const f of (Array.isArray(list) ? list : []).slice(0, MAX_FILES)) {
    const name = clean(f && f.name, 120).replace(/[\\/:*?"<>|]/g, '_') || 'Dokument';
    const type = TYPES[f && f.typ] ? f.typ : 'other';
    const data = String((f && f.data) || '').replace(/^data:[^,]*,/, '');
    if (!/^[A-Za-z0-9+/=\s]+$/.test(data)) return { error: `„${name}“ konnte nicht gelesen werden.` };
    const buf = Buffer.from(data, 'base64');
    const kind = sniff(buf);
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (!kind || !kind.ext.includes(ext)) return { error: `„${name}“: Bitte PDF, Word (DOC/DOCX), JPG oder PNG hochladen.` };
    total += buf.length;
    files.push({ name, type, mime: kind.mime, data: buf.toString('base64'), size: buf.length });
  }
  if (total > MAX_TOTAL_BYTES) return { error: 'Die Dateien sind zusammen größer als 3 MB. Bitte kleinere Dateien wählen.' };
  return { files };
}

// ---------- Eingaben prüfen ----------
function validate(b, jobs) {
  const d = {
    stelle: clean(b.stelle, 20),
    anrede: clean(b.anrede, 20),
    vorname: clean(b.vorname, 80),
    nachname: clean(b.nachname, 80),
    email: clean(b.email, 160).toLowerCase(),
    telefon: clean(b.telefon, 40),
    gehalt: clean(b.gehalt, 40),
    eintritt: clean(b.eintritt, 10),
  };
  const errors = {};
  let job = null;
  if (d.stelle === 'initiativ') job = { id: 'initiativ', title: 'Initiativbewerbung' };
  else job = jobs.find((j) => String(j.id) === d.stelle) || null;
  if (!job) errors.stelle = 'Bitte wähle eine Stelle aus.';
  if (!GENDERS.includes(d.anrede)) errors.anrede = 'Bitte wähle eine Anrede.';
  if (!d.vorname) errors.vorname = 'Bitte gib deinen Vornamen an.';
  if (!d.nachname) errors.nachname = 'Bitte gib deinen Nachnamen an.';
  if (!isMail(d.email)) errors.email = 'Bitte gib eine gültige E-Mail-Adresse an.';
  if (!/^[+0-9][0-9 ()/.-]{5,}$/.test(d.telefon)) errors.telefon = 'Bitte gib eine Telefonnummer an, unter der wir dich erreichen.';
  if (d.eintritt && !/^\d{4}-\d{2}-\d{2}$/.test(d.eintritt)) errors.eintritt = 'Bitte ein gültiges Datum wählen.';
  if (b.datenschutz !== true && b.datenschutz !== 'ja') errors.datenschutz = 'Bitte bestätige die Datenschutzhinweise.';
  return { d, job, errors };
}

const deDate = (iso) => (iso ? iso.split('-').reverse().join('.') : '');

// ---------- heyrecruit ----------
let tokenCache = null;   // { token, until } – pro Funktionsinstanz

async function heyFetch(path, init, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 15000);
  try {
    const r = await fetch(HEY_API + '/' + path, { ...init, signal: ctrl.signal });
    let body = null;
    try { body = await r.json(); } catch { body = null; }
    return { status: r.status, body };
  } finally {
    clearTimeout(timer);
  }
}

async function heyToken(force) {
  if (!force && tokenCache && tokenCache.until > Date.now()) return tokenCache.token;
  const form = new URLSearchParams({ client_id: process.env.HEYRECRUIT_CLIENT_ID, client_secret: process.env.HEYRECRUIT_CLIENT_SECRET });
  const { body } = await heyFetch('auth', { method: 'POST', body: form, headers: { accept: 'application/json' } });
  const data = body && body.status === 'success' && body.data;
  if (!data || !data.token) throw new Error('heyrecruit: Anmeldung fehlgeschlagen (Client-ID/Secret prüfen).');
  tokenCache = { token: data.token, until: (Number(data.expiration) || 0) * 1000 - 60000 };
  return data.token;
}

async function heyCall(path, method, payload, timeoutMs) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await heyToken(attempt > 0);
    const headers = { authorization: 'Bearer ' + token, accept: 'application/json' };
    let url = path;
    const init = { method, headers };
    if (method === 'GET') url += '?' + new URLSearchParams(payload).toString();
    else { headers['content-type'] = 'application/json; charset=UTF-8'; init.body = JSON.stringify(payload); }
    const res = await heyFetch(url, init, timeoutMs);
    if (res.status === 401 && attempt === 0) { tokenCache = null; continue; }
    return res;
  }
  return { status: 401, body: null };
}

// Frage-ID des Dokumenten-Uploads aus dem Bewerbungsformular der Stelle (jede Stelle hat ihr eigenes Formular).
async function documentQuestionId(jobId, locationId) {
  try {
    const { status, body } = await heyCall('jobs/view', 'GET', { company: COMPANY_ID, job_id: jobId, company_location_id: locationId, language: 'de' });
    if (status !== 200 || !body || !body.data) return '';
    for (const sec of body.data.job_sections || []) {
      for (const el of sec.job_section_elements || []) {
        if (el.element_type !== 'form') continue;
        const form = JSON.parse(((el.job_section_element_strings || [])[0] || {}).text || '[]');
        for (const cat of form) for (const q of cat.questions || []) if (q.form_type === 'document') return String(q.id);
      }
    }
  } catch { /* ohne Frage-ID weiter */ }
  return '';
}

async function sendToHeyrecruit(d, job, files) {
  const jobId = job.id === 'initiativ' ? Number(process.env.HEYRECRUIT_INITIATIV_JOB || 0) : job.id;
  if (!jobId) return { ok: false, skip: true };
  const locationId = job.locationId || Number(process.env.HEYRECRUIT_LOCATION_ID || 50962);
  const questionId = files.length ? await documentQuestionId(jobId, locationId) : '';
  const payload = {
    applicant: {
      job_id: jobId,
      company_location_id: locationId,
      company_id: COMPANY_ID,
      document_type: '',
      gender: d.anrede,
      first_name: d.vorname,
      last_name: d.nachname,
      email: d.email,
      mobile_phone: d.telefon,
      salary: d.gehalt,
      earliest_begin_date: deDate(d.eintritt),
      consent_form_accepted: true,
      files: files.map((f) => ({ name: f.name, type: f.type, content_type: f.mime, question_id: questionId, data: f.data })),
    },
    analytics: { referrer: PAGE_URL, utm_source: 'website', utm_medium: 'karriereseite' },
  };
  const { status, body } = await heyCall('applicant-jobs/apply', 'POST', payload, 50000);
  if (body && body.status === 'success') return { ok: true };
  if (body && body.detail === 'Validation error') return { ok: false, validation: body.errors || {} };
  if (body && body.detail === 'Conflict') return { ok: false, conflict: typeof body.errors === 'string' ? body.errors : 'Du hast dich auf diese Stelle bereits beworben.' };
  if (body && body.detail === 'Gone') return { ok: false, gone: true };
  return { ok: false, status };
}

// ---------- E-Mail über Resend ----------
async function resend(payload) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return r.ok;
}

async function sendByMail(d, job, files) {
  const lines = [
    `Neue Bewerbung über drfrank-steuer.de/bewerbung`,
    ``,
    `Stelle:            ${job.title}`,
    `Anrede:            ${d.anrede}`,
    `Name:              ${d.vorname} ${d.nachname}`,
    `E-Mail:            ${d.email}`,
    `Telefon:           ${d.telefon}`,
    `Gehaltsvorstellung: ${d.gehalt || '–'}`,
    `Frühester Eintritt: ${deDate(d.eintritt) || '–'}`,
    ``,
    `Unterlagen: ${files.length ? files.map((f) => `${TYPES[f.type]}: ${f.name}`).join(', ') : 'keine'}`,
    ``,
    `Die Datenschutzhinweise wurden bestätigt. Bewerbungsdaten bitte nach Abschluss des Verfahrens löschen (siehe Datenschutzerklärung).`,
  ];
  const ok = await resend({
    from: process.env.CONTACT_FROM,
    to: mailTo().split(',').map((s) => s.trim()).filter(Boolean),
    reply_to: d.email,
    subject: `Bewerbung: ${job.title} – ${d.vorname} ${d.nachname}`,
    text: lines.join('\n'),
    attachments: files.map((f) => ({ filename: f.name, content: f.data })),
  });
  if (ok && process.env.BEWERBUNG_BESTAETIGUNG !== '0') {
    await resend({
      from: process.env.CONTACT_FROM,
      to: [d.email],
      reply_to: mailTo().split(',')[0].trim(),
      subject: 'Deine Bewerbung bei Dr. Andreas Frank Steuerberatung',
      text: [
        `Hallo ${d.vorname},`,
        ``,
        `vielen Dank für deine Bewerbung (${job.title}). Deine Unterlagen sind bei uns angekommen.`,
        `Wir sehen sie uns in Ruhe an und melden uns zeitnah bei dir – meist für ein erstes, unverbindliches Kennenlernen.`,
        ``,
        `Fragen? Ruf uns gern an: 0621 84 15 299`,
        ``,
        `Viele Grüße`,
        `Dr. Andreas Frank und Team`,
        `Obere Riedstraße 42, 68309 Mannheim · drfrank-steuer.de`,
      ].join('\n'),
    }).catch(() => {});
  }
  return { ok };
}

// ---------- Lebenslauf auslesen (nur mit heyrecruit) ----------
async function extractCv(b) {
  if (!heyReady()) return { status: 200, body: { ok: false, aus: true } };
  const f = checkFiles([{ name: b.datei && b.datei.name, typ: 'cv', data: b.datei && b.datei.data }]);
  if (f.error || !f.files.length) return { status: 400, body: { ok: false, error: f.error || 'Keine Datei.' } };
  const file = f.files[0];
  if (!/pdf|word/.test(file.mime)) return { status: 200, body: { ok: false } };
  const { body } = await heyCall('cv/extract', 'POST', { file: { name: file.name, data: file.data }, company: COMPANY_ID }, 30000);
  const data = body && body.data;
  if (!data || data.status !== 'done' || !data.fields) return { status: 200, body: { ok: false } };
  const x = data.fields;
  const felder = {
    anrede: GENDERS.includes(x.gender) ? x.gender : '',
    vorname: clean(x.first_name, 80),
    nachname: clean(x.last_name, 80),
    email: clean(x.email, 160),
    telefon: clean(x.mobile_phone || x.phone, 40),
  };
  return { status: 200, body: { ok: true, felder } };
}

// ---------- Missbrauchsschutz (ohne Google reCAPTCHA) ----------
const hits = new Map();
function tooMany(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 8;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, bereit: heyReady() || mailReady(), weg: heyReady() ? 'heyrecruit' : mailReady() ? 'email' : null, lebenslaufAuslesen: heyReady() });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Nur GET und POST erlaubt.' });
  }

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unbekannt';
  if (tooMany(ip)) return res.status(429).json({ ok: false, error: 'Zu viele Versuche. Bitte warte ein paar Minuten.' });

  try {
    if (b.aktion === 'lebenslauf') {
      const r = await extractCv(b);
      return res.status(r.status).json(r.body);
    }

    // Honeypot und Mindestzeit: Bots füllen das versteckte Feld aus oder schicken sofort ab
    if (b.website || (Number(b.dauer) > 0 && Number(b.dauer) < 2500)) return res.status(200).json({ ok: true });

    if (!heyReady() && !mailReady()) {
      return res.status(503).json({ ok: false, nichtEingerichtet: true, error: 'Der Versand über die Website ist noch nicht eingerichtet.' });
    }

    let jobs = [];
    try { jobs = await loadJobs(); } catch { jobs = []; }
    const { d, job, errors } = validate(b, jobs);
    if (Object.keys(errors).length) return res.status(400).json({ ok: false, error: 'Bitte prüfe die markierten Felder.', felder: errors });

    const f = checkFiles(b.dateien);
    if (f.error) return res.status(400).json({ ok: false, error: f.error, felder: { dateien: f.error } });

    if (heyReady()) {
      const r = await sendToHeyrecruit(d, job, f.files);
      if (r.ok) return res.status(200).json({ ok: true, weg: 'heyrecruit' });
      if (r.validation) {
        const map = { first_name: 'vorname', last_name: 'nachname', email: 'email', mobile_phone: 'telefon', gender: 'anrede', earliest_begin_date: 'eintritt', salary: 'gehalt' };
        const felder = {};
        for (const [k, v] of Object.entries(r.validation)) felder[map[k] || 'allgemein'] = Array.isArray(v) ? v.join(' ') : typeof v === 'object' ? Object.values(v).join(' ') : String(v);
        return res.status(400).json({ ok: false, error: 'Bitte prüfe die markierten Felder.', felder });
      }
      if (r.conflict) return res.status(409).json({ ok: false, error: r.conflict });
      if (r.gone) return res.status(410).json({ ok: false, error: 'Diese Stelle ist leider nicht mehr ausgeschrieben. Bewirb dich gern auf eine andere Stelle oder initiativ.' });
      if (!r.skip) console.error('[bewerbung] heyrecruit nicht erreichbar, Status', r.status);
    }

    if (mailReady()) {
      const r = await sendByMail(d, job, f.files);
      if (r.ok) return res.status(200).json({ ok: true, weg: 'email' });
    }
    return res.status(502).json({ ok: false, error: 'Deine Bewerbung konnte gerade nicht übermittelt werden. Bitte versuch es gleich noch einmal oder schick sie uns per E-Mail.' });
  } catch (err) {
    console.error('[bewerbung]', err && err.message);
    return res.status(502).json({ ok: false, error: 'Deine Bewerbung konnte gerade nicht übermittelt werden. Bitte versuch es gleich noch einmal oder schick sie uns per E-Mail.' });
  }
};

module.exports._test = { validate, checkFiles, sniff, deDate };
