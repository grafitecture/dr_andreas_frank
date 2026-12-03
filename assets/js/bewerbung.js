/* Bewerberseite /bewerbung: Stelle wählen, Unterlagen hochladen, Kontaktdaten, absenden.
   Stellen live aus /api/jobs (heyrecruit), Versand an /api/bewerbung (heyrecruit-API oder E-Mail).
   Ohne fremde Skripte, ohne Cookies; alles mit textContent gebaut. */
(function () {
  'use strict';
  var form = document.querySelector('[data-apply-form]');
  if (!form || !window.fetch || !window.FileReader) return;

  var started = Date.now();
  var MAX_BYTES = 3 * 1024 * 1024;
  var MAX_FILES = 5;
  var EXT = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'];
  var TYPES = [['cv', 'Lebenslauf'], ['certificate', 'Zeugnis/Bescheinigung'], ['covering_letter', 'Anschreiben'], ['other', 'Sonstiges']];
  var WA = '4915170805687';
  var PORTAL = 'https://drfrank-steuer.heyrecruit.de/?page=jobs';

  var list = form.querySelector('[data-job-list]');
  var detail = form.querySelector('[data-job-detail]');
  var fileInput = form.querySelector('[data-file-input]');
  var drop = form.querySelector('[data-drop]');
  var fileList = form.querySelector('[data-file-list]');
  var cvStatus = form.querySelector('[data-cv-status]');
  var status = form.querySelector('[data-apply-status]');
  var submit = form.querySelector('[data-apply-submit]');
  var fallback = form.querySelector('[data-apply-fallback]');
  var setup = form.querySelector('[data-apply-setup]');
  var done = document.querySelector('[data-apply-done]');
  var aside = document.querySelector('.b-aside');
  var waLink = document.querySelector('[data-whatsapp]');
  var portalLink = form.querySelector('[data-portal-link]');
  var mailLink = form.querySelector('[data-mail-link]');

  var jobs = [];            // aktuelle Stellen aus /api/jobs
  var files = [];           // { name, typ, data, size }
  var cvEnabled = false;    // heyrecruit liest Lebensläufe aus
  var cvDone = false;
  var noFileOk = false;
  var busy = false;

  // ---------- kleine Helfer ----------
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function icon(id) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function totalBytes() { return files.reduce(function (s, f) { return s + f.size; }, 0); }
  function field(name) { return form.elements[name]; }
  function selectedValue() { var c = form.querySelector('input[name="stelle"]:checked'); return c ? c.value : ''; }
  function jobById(id) { for (var i = 0; i < jobs.length; i++) if (String(jobs[i].id) === String(id)) return jobs[i]; return null; }
  function safeUrl(u) { return /^https:\/\/drfrank-steuer\.heyrecruit\.de\//.test(u || '') ? u : PORTAL; }

  function setError(name, msg) {
    var box = form.querySelector('[data-error="' + name + '"]');
    if (box) { box.textContent = msg || ''; box.hidden = !msg; if (msg && !box.id) box.id = 'fehler-' + name; }
    var inputs = form.querySelectorAll('[name="' + name + '"]');
    Array.prototype.forEach.call(inputs, function (i) {
      if (msg) { i.setAttribute('aria-invalid', 'true'); if (box) i.setAttribute('aria-describedby', box.id); }
      else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }
    });
  }
  function clearErrors() {
    Array.prototype.forEach.call(form.querySelectorAll('[data-error]'), function (b) { setError(b.getAttribute('data-error'), ''); });
  }
  function say(msg, state) { status.textContent = msg || ''; if (state) status.setAttribute('data-state', state); else status.removeAttribute('data-state'); }

  // ---------- Stellen ----------
  function pick(job) {
    var label = el('label', 'pick' + (job.id === 'initiativ' ? ' pick--initiativ' : ''));
    var input = el('input');
    input.type = 'radio'; input.name = 'stelle'; input.value = job.id; input.required = true;
    input.setAttribute('data-location', job.locationId || '');
    var box = el('span', 'pick__box');
    box.appendChild(el('span', 'pick__title', job.title));
    box.appendChild(el('span', 'pick__meta', job.meta || [job.city, job.employment].filter(Boolean).join(' · ')));
    label.appendChild(input); label.appendChild(box);
    return label;
  }

  function renderJobs() {
    var keep = selectedValue() || params.get('stelle') || '';
    list.textContent = '';
    jobs.forEach(function (j) { list.appendChild(pick(j)); });
    list.appendChild(pick({ id: 'initiativ', title: 'Initiativbewerbung', meta: 'Nichts Passendes dabei? Bewirb dich trotzdem.' }));
    choose(keep);
  }

  function choose(id) {
    var input = id && list.querySelector('input[value="' + String(id).replace(/[^\w-]/g, '') + '"]');
    if (input) input.checked = true;
    showDetail();
  }

  function sectionCol(s) {
    var col = el('div');
    col.appendChild(el('h4', '', s.title));
    var ul = el('ul');
    s.items.forEach(function (t) { ul.appendChild(el('li', '', t)); });
    col.appendChild(ul);
    return col;
  }

  function showDetail() {
    var id = selectedValue();
    var job = jobById(id);
    var input = form.querySelector('input[name="stelle"]:checked');
    var location = input ? input.getAttribute('data-location') : '';
    detail.textContent = '';
    detail.hidden = !id;

    // WhatsApp, Bewerberportal und E-Mail auf die gewählte Stelle einstellen
    var waText = 'Bewerbung starten' + (id && id !== 'initiativ' ? ': ' + id + '_' + location : '');
    if (waLink) waLink.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(waText);
    if (portalLink) portalLink.href = job ? safeUrl(job.applyUrl) : PORTAL;
    var title = job ? job.title : (id === 'initiativ' ? 'Initiativbewerbung' : '');
    if (mailLink) mailLink.href = 'mailto:info@drfrank-steuer.de?subject=' + encodeURIComponent('Bewerbung' + (title ? ': ' + title : ''));
    if (id && window.history && history.replaceState) {
      var url = new URL(window.location.href);
      url.searchParams.set('stelle', id);
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
    if (!id) return;

    var head = el('div', 'b-job__head');
    var txt = el('div');
    if (id === 'initiativ') {
      txt.appendChild(el('p', 'b-job__title', 'Initiativbewerbung'));
      txt.appendChild(el('p', 'b-job__meta', 'Lade deinen Lebenslauf hoch und sag uns gern, was dich interessiert – wir melden uns.'));
      head.appendChild(txt);
      detail.appendChild(head);
      return;
    }
    var label = input ? input.parentNode.querySelector('.pick__title') : null;
    var metaEl = input ? input.parentNode.querySelector('.pick__meta') : null;
    txt.appendChild(el('p', 'b-job__title', job ? job.title : (label ? label.textContent : '')));
    txt.appendChild(el('p', 'b-job__meta', job ? [job.city, job.employment].filter(Boolean).join(' · ') + (job.subtitle && !/ab sofort/i.test(job.subtitle) ? ' · ' + job.subtitle : '') : (metaEl ? metaEl.textContent : '')));
    head.appendChild(txt);
    var share = el('button', 'b-share');
    share.type = 'button';
    share.appendChild(icon('i-share'));
    share.appendChild(document.createTextNode('Teilen'));
    share.addEventListener('click', function () { shareJob(job ? job.title : 'Stelle', share); });
    head.appendChild(share);
    detail.appendChild(head);

    if (job && job.sections && job.sections.length) {
      var ad = el('details', 'b-job__ad');
      ad.appendChild(el('summary', '', 'Stellenanzeige lesen'));
      var cols = el('div', 'job__cols');
      // Aufgaben und Profil; die Vorteile stehen ausführlich auf der Karriereseite
      job.sections.forEach(function (s) { if (s.items && s.items.length && !/vorteil/i.test(s.title)) cols.appendChild(sectionCol(s)); });
      ad.appendChild(cols);
      var more = el('a', 'b-more', 'Alle Vorteile auf der Karriereseite');
      more.href = 'karriere.html#vorteile';
      ad.appendChild(more);
      detail.appendChild(ad);
    }
  }

  function shareJob(title, btn) {
    var url = window.location.href;
    var text = title + ' – Kanzlei Dr. Andreas Frank, Mannheim';
    if (navigator.share) { navigator.share({ title: text, url: url }).catch(function () {}); return; }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () {
        var old = btn.lastChild.textContent; btn.lastChild.textContent = 'Link kopiert';
        setTimeout(function () { btn.lastChild.textContent = old; }, 2000);
      });
    }
  }

  // ---------- Dateien ----------
  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(file);
    });
  }
  // Große Fotos (z. B. Zeugnis vom Handy) verkleinern: längste Seite 2200 px, JPEG 82 %
  function shrinkImage(dataUrl) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, 2200 / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { resolve(dataUrl); };
      img.src = dataUrl;
    });
  }
  function bytesOf(dataUrl) { var b64 = dataUrl.split(',')[1] || ''; return Math.floor(b64.length * 3 / 4) - (b64.slice(-2) === '==' ? 2 : b64.slice(-1) === '=' ? 1 : 0); }

  function addFiles(fileListLike) {
    setError('dateien', '');
    var incoming = Array.prototype.slice.call(fileListLike || []);
    var chain = Promise.resolve();
    incoming.forEach(function (file) {
      chain = chain.then(function () {
        if (files.length >= MAX_FILES) { setError('dateien', 'Höchstens ' + MAX_FILES + ' Dateien.'); return; }
        var ext = (file.name.split('.').pop() || '').toLowerCase();
        if (EXT.indexOf(ext) < 0) { setError('dateien', '„' + file.name + '“: Bitte PDF, Word (DOC/DOCX), JPG oder PNG hochladen.'); return; }
        return readAsDataUrl(file).then(function (url) {
          var name = file.name;
          if ((ext === 'jpg' || ext === 'jpeg' || ext === 'png') && file.size > 900 * 1024) {
            return shrinkImage(url).then(function (small) { name = name.replace(/\.(png|jpe?g)$/i, '.jpg'); return { url: small, name: name }; });
          }
          return { url: url, name: name };
        }).then(function (r) {
          var size = bytesOf(r.url);
          if (totalBytes() + size > MAX_BYTES) {
            setError('dateien', '„' + file.name + '“ ist zu groß: Alle Dateien zusammen dürfen höchstens 3 MB haben. Tipp: PDF verkleinern oder nur den Lebenslauf hochladen.');
            return;
          }
          var hasCv = files.some(function (f) { return f.typ === 'cv'; });
          var entry = { name: r.name, typ: hasCv ? 'certificate' : 'cv', data: r.url.split(',')[1], size: size };
          files.push(entry);
          renderFiles();
          if (entry.typ === 'cv') readCv(entry, ext);
        });
      });
    });
    chain.catch(function () { setError('dateien', 'Eine Datei konnte nicht gelesen werden. Bitte versuch es noch einmal.'); });
    if (fileInput) fileInput.value = '';
  }

  function renderFiles() {
    fileList.textContent = '';
    files.forEach(function (f, i) {
      var li = el('li', 'file');
      var info = el('div', 'file__info');
      info.appendChild(el('span', 'file__name', f.name));
      info.appendChild(el('span', 'file__size', kb(f.size)));
      li.appendChild(info);
      var sel = el('select', 'file__type');
      sel.setAttribute('aria-label', 'Art des Dokuments „' + f.name + '“');
      TYPES.forEach(function (t) { var o = el('option', '', t[1]); o.value = t[0]; if (t[0] === f.typ) o.selected = true; sel.appendChild(o); });
      sel.addEventListener('change', function () { f.typ = sel.value; });
      li.appendChild(sel);
      var rm = el('button', 'file__remove');
      rm.type = 'button';
      rm.appendChild(icon('i-trash'));
      rm.appendChild(el('span', 'visually-hidden', '„' + f.name + '“ entfernen'));
      rm.addEventListener('click', function () { files.splice(i, 1); renderFiles(); });
      li.appendChild(rm);
      fileList.appendChild(li);
    });
    drop.classList.toggle('has-files', files.length > 0);
    var strong = drop.querySelector('.drop__text strong');
    if (strong) strong.textContent = files.length ? 'Weiteres Dokument ablegen' : 'Lebenslauf hier ablegen';
  }

  // Lebenslauf auslesen (nur wenn heyrecruit verbunden ist) und leere Felder vorfüllen
  function readCv(entry, ext) {
    if (!cvEnabled || cvDone || ['pdf', 'doc', 'docx'].indexOf(ext) < 0) return;
    cvDone = true;
    cvStatus.hidden = false;
    cvStatus.textContent = 'Wir lesen deinen Lebenslauf aus und füllen das Formular vor …';
    fetch('/api/bewerbung', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ aktion: 'lebenslauf', datei: { name: entry.name, data: entry.data } }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || !res.ok || !res.felder) { cvStatus.hidden = true; return; }
        var n = 0;
        ['vorname', 'nachname', 'email', 'telefon'].forEach(function (k) {
          var input = field(k);
          if (input && !input.value && res.felder[k]) { input.value = res.felder[k]; setError(k, ''); n++; }
        });
        if (res.felder.anrede && !form.querySelector('input[name="anrede"]:checked')) {
          var a = form.querySelector('input[name="anrede"][value="' + res.felder.anrede + '"]');
          if (a) { a.checked = true; setError('anrede', ''); n++; }
        }
        if (n) say('');
        cvStatus.textContent = n ? 'Wir haben ' + n + ' Angaben aus deinem Lebenslauf übernommen – bitte kurz prüfen.' : '';
        cvStatus.hidden = !n;
      })
      .catch(function () { cvStatus.hidden = true; });
  }

  // ---------- Absenden ----------
  function collect() {
    var a = form.querySelector('input[name="anrede"]:checked');
    return {
      stelle: selectedValue(),
      anrede: a ? a.value : '',
      vorname: field('vorname').value.trim(),
      nachname: field('nachname').value.trim(),
      email: field('email').value.trim(),
      telefon: field('telefon').value.trim(),
      gehalt: field('gehalt').value.trim(),
      eintritt: field('eintritt').value,
      datenschutz: field('datenschutz').checked,
      website: field('website').value,
      dauer: Date.now() - started,
      dateien: files.map(function (f) { return { name: f.name, typ: f.typ, data: f.data }; }),
    };
  }

  function check(d) {
    var e = {};
    if (!d.stelle) e.stelle = 'Bitte wähle eine Stelle aus – oder „Initiativbewerbung“.';
    if (!d.anrede) e.anrede = 'Bitte wähle eine Anrede.';
    if (!d.vorname) e.vorname = 'Bitte gib deinen Vornamen an.';
    if (!d.nachname) e.nachname = 'Bitte gib deinen Nachnamen an.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) e.email = 'Bitte gib eine gültige E-Mail-Adresse an.';
    if (!/^[+0-9][0-9 ()/.-]{5,}$/.test(d.telefon)) e.telefon = 'Bitte gib eine Telefonnummer an, unter der wir dich erreichen.';
    if (!d.datenschutz) e.datenschutz = 'Bitte bestätige die Datenschutzhinweise.';
    return e;
  }

  function showErrors(errs) {
    var first = null;
    Object.keys(errs).forEach(function (k) {
      setError(k, errs[k]);
      if (!first) first = form.querySelector('[name="' + k + '"]') || form.querySelector('[data-error="' + k + '"]');
    });
    if (first) {
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (first.focus) setTimeout(function () { first.focus({ preventScroll: true }); }, 350);
    }
  }

  function finish(d) {
    form.hidden = true;
    if (aside) aside.hidden = true;
    done.hidden = false;
    var t = done.querySelector('[data-done-title]');
    if (t) t.textContent = 'Danke, ' + d.vorname + '! Deine Bewerbung ist angekommen.';
    var hero = document.querySelector('.b-hero');
    if (hero) hero.hidden = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    done.focus({ preventScroll: true });
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (busy) return;
    clearErrors();
    say('');
    fallback.hidden = true;
    var d = collect();
    var errs = check(d);
    if (Object.keys(errs).length) { showErrors(errs); say('Bitte prüfe die markierten Felder.', 'error'); return; }
    if (!files.length && !noFileOk) {
      noFileOk = true;
      showErrors({ dateien: 'Du hast noch keinen Lebenslauf hochgeladen. Er hilft uns sehr – trotzdem ohne absenden? Dann klick noch einmal auf „Bewerbung absenden“.' });
      return;
    }
    busy = true;
    submit.disabled = true;
    say('Deine Bewerbung wird gesendet …');
    fetch('/api/bewerbung', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { return { status: r.status, body: b }; }); })
      .then(function (r) {
        if (r.status === 200 && r.body.ok) { finish(d); return; }
        if (r.body && r.body.felder) showErrors(r.body.felder);
        if (r.status === 503 || r.status === 502 || r.status >= 500 || !r.body.error) fallback.hidden = false;
        say((r.body && r.body.error) || 'Deine Bewerbung konnte gerade nicht gesendet werden. Bitte versuch es noch einmal.', 'error');
      })
      .catch(function () {
        fallback.hidden = false;
        say('Keine Verbindung. Bitte prüfe dein Internet und versuch es noch einmal.', 'error');
      })
      .then(function () { busy = false; submit.disabled = false; });
  });

  // ---------- Ereignisse ----------
  list.addEventListener('change', function () { setError('stelle', ''); showDetail(); });
  form.addEventListener('input', function (ev) { if (ev.target.name && ev.target.getAttribute('aria-invalid')) setError(ev.target.name, ''); });
  form.addEventListener('change', function (ev) { if (ev.target.name === 'anrede' || ev.target.name === 'datenschutz') setError(ev.target.name, ''); });
  fileInput.addEventListener('change', function () { addFiles(fileInput.files); });
  ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
  drop.addEventListener('drop', function (e) { if (e.dataTransfer) addFiles(e.dataTransfer.files); });
  drop.addEventListener('click', function (e) { if (e.target === drop || e.target.closest('.drop__icon, .drop__formats')) fileInput.click(); });

  // ---------- Start ----------
  var params = new URLSearchParams(window.location.search);
  choose(params.get('stelle'));

  fetch('/api/jobs', { headers: { accept: 'application/json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) { if (data && data.ok && Array.isArray(data.jobs)) { jobs = data.jobs; renderJobs(); } })
    .catch(function () {});

  fetch('/api/bewerbung', { headers: { accept: 'application/json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (s) {
      if (!s) return;
      cvEnabled = !!s.lebenslaufAuslesen;
      if (setup) setup.hidden = !!s.bereit;
    })
    .catch(function () {});
})();
