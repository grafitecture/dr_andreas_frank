/* Karriereseite: offene Stellen live aus dem Bewerbermanagement (heyrecruit) über /api/jobs; „Jetzt bewerben“ führt auf /bewerbung.
   Im HTML steht bereits ein Stand der Liste. Antwortet /api/jobs nicht (z. B. lokal per Doppelklick geöffnet),
   bleibt dieser Stand einfach stehen. Alles wird mit textContent gebaut – kein fremdes HTML auf der Seite. */
(function () {
  'use strict';
  var list = document.querySelector('[data-jobs]');
  var status = document.querySelector('[data-jobs-status]');
  if (!list || !window.fetch) return;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function render(job) {
    var li = el('li', 'job');
    var det = el('details', 'job__item');
    var sum = el('summary');
    sum.appendChild(el('span', 'job__title', job.title));
    sum.appendChild(el('span', 'job__meta', [job.city, job.employment].filter(Boolean).join(' · ')));
    det.appendChild(sum);

    var body = el('div', 'job__body');
    if (job.subtitle && !/ab sofort/i.test(job.subtitle)) body.appendChild(el('p', 'job__sub', job.subtitle));
    var cols = el('div', 'job__cols');
    (job.sections || []).forEach(function (s) {
      if (/vorteil/i.test(s.title) || !s.items || !s.items.length) return;
      var col = el('div');
      col.appendChild(el('h4', '', s.title));
      var ul = el('ul');
      s.items.forEach(function (t) { ul.appendChild(el('li', '', t)); });
      col.appendChild(ul);
      cols.appendChild(col);
    });
    if (cols.children.length) body.appendChild(cols);

    var row = el('div', 'btn-row');
    var apply = el('a', 'btn btn--primary', 'Jetzt bewerben');
    apply.href = 'bewerbung.html?stelle=' + encodeURIComponent(job.id);
    apply.appendChild(el('span', 'visually-hidden', ': ' + job.title));
    row.appendChild(apply);
    body.appendChild(row);
    det.appendChild(body);
    li.appendChild(det);
    return li;
  }

  fetch('/api/jobs', { headers: { accept: 'application/json' }, credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !data.ok || !Array.isArray(data.jobs)) return;  // Stand im HTML bleibt stehen
      var open = Array.prototype.map.call(list.querySelectorAll('details[open] .job__title'), function (n) { return n.textContent; });
      list.textContent = '';
      data.jobs.forEach(function (job) {
        var li = render(job);
        if (open.indexOf(job.title) > -1) li.querySelector('details').open = true;
        list.appendChild(li);
      });
      if (status) status.textContent = data.jobs.length ? '' : 'Gerade ist keine Stelle ausgeschrieben. Bewirb dich gern initiativ – wir freuen uns auf dich.';
    })
    .catch(function () { /* Netzwerkfehler: Stand im HTML bleibt stehen */ });
})();
