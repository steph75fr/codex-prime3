(() => {
  'use strict';
  const VERSION = '2026-12-07';
  const KEY = 'codex-prime3:consentement';
  const usages = { statistiques: 'Statistiques', videos: 'Vidéos et cartes externes' };
  const denied = () => ({ statistiques: false, videos: false });
  function expiry(date) {
    const end = new Date(date);
    const day = end.getUTCDate();
    end.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + 6);
    const last = new Date(end);
    last.setUTCMonth(last.getUTCMonth() + 1, 0);
    end.setUTCDate(Math.min(day, last.getUTCDate()));
    return end.toISOString();
  }
  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved?.version === VERSION && Number.isFinite(Date.parse(saved.date)) &&
          Date.parse(saved.date) <= Date.now() && saved.expiration === expiry(saved.date) &&
          Date.parse(saved.expiration) > Date.now() &&
          Object.keys(usages).every(k => typeof saved.choix?.[k] === 'boolean')) return saved;
    } catch { /* No storage or invalid data: default to refusal. */ }
    return null;
  }
  let saved = read();
  let expiryTimer;
  const allowed = usage => Boolean(saved && Date.parse(saved.expiration) > Date.now() && saved.choix[usage] === true);
  const decided = () => Boolean(saved && Date.parse(saved.expiration) > Date.now());
  const panel = document.createElement('dialog');
  panel.className = 'consent-dialog';
  panel.setAttribute('aria-labelledby', 'consent-title');
  panel.innerHTML = `<h2 id="consent-title">Paramétrer vos choix</h2>
    <div data-consent-first><p>Choisissez si vous autorisez les statistiques et les contenus externes. <a href="cookies.html">En savoir plus sur les traceurs</a>.</p>
    <div class="consent-actions"><button type="button" data-action="refuse">Tout refuser</button><button type="button" data-action="custom">Personnaliser</button><button type="button" data-action="accept">Tout accepter</button></div></div>
    <form data-consent-custom hidden><p>Les usages facultatifs peuvent être autorisés séparément.</p>
    ${Object.entries(usages).map(([key,label]) => `<label class="consent-row"><span>${label}</span><span class="consent-switch"><input type="checkbox" role="switch" name="${key}" aria-label="${label}"><span class="consent-state">Non</span></span></label>`).join('')}
    <div class="consent-actions"><button type="button" data-action="back">Retour</button><button type="submit">Enregistrer mes choix</button></div></form>`;
  document.body.append(panel);
  const first = panel.querySelector('[data-consent-first]');
  const form = panel.querySelector('form');
  let returnFocus;
  function show(custom = false) {
    if (!panel.open) returnFocus = document.activeElement;
    first.hidden = custom;
    form.hidden = !custom;
    if (custom) for (const input of form.querySelectorAll('input')) {
      input.checked = allowed(input.name);
      input.nextElementSibling.textContent = input.checked ? 'Oui' : 'Non';
    }
    if (!panel.open) panel.showModal();
    (custom ? form.querySelector('input') : first.querySelector('button')).focus();
  }
  function notify() {
    clearTimeout(expiryTimer);
    if (decided()) expiryTimer = setTimeout(() => {
      if (decided()) notify();
      else { if (saved && Object.values(saved.choix).some(Boolean)) { saved = null; location.reload(); return; } saved = null; show(); notify(); }
    }, Math.min(Date.parse(saved.expiration) - Date.now() + 1, 2147483647));
    document.dispatchEvent(new Event('consentement:change'));
  }
  function save(choices) {
    const withdrawn = Object.keys(usages).some(k => allowed(k) && !choices[k]);
    const date = new Date().toISOString();
    saved = { version: VERSION, date, expiration: expiry(date), choix: choices };
    let persisted = false;
    try { localStorage.setItem(KEY, JSON.stringify(saved)); persisted = true; } catch { /* choices still apply to this page */ }
    panel.close();
    if (returnFocus instanceof HTMLElement) returnFocus.focus();
    // Executed third-party scripts cannot reliably be unloaded. Restart the page on withdrawal.
    if (withdrawn && persisted) { location.reload(); return; }
    if (withdrawn) { for (const host of document.querySelectorAll('[data-consent-mounted]')) host.replaceChildren(); location.reload(); return; }
    activateStatistics();
    notify();
  }
  panel.addEventListener('cancel', event => { event.preventDefault(); save(denied()); });
  panel.addEventListener('click', event => {
    switch (event.target.dataset.action) {
      case 'refuse': save(denied()); break;
      case 'accept': save({ statistiques: true, videos: true }); break;
      case 'custom': show(true); break;
      case 'back': show(); break;
    }
  });
  form.addEventListener('change', event => { event.target.nextElementSibling.textContent = event.target.checked ? 'Oui' : 'Non'; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    save(Object.fromEntries(Object.keys(usages).map(k => [k, form.elements[k].checked])));
  });
  document.querySelectorAll('[data-consent-open]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); show(); }));
  // Optional statistics scripts must live inside inert templates, never in the initial document.
  function activateStatistics() {
    if (!allowed('statistiques')) return;
    document.querySelectorAll('template[data-consent-statistiques]').forEach(template => {
      if (template.dataset.loaded) return;
      template.dataset.loaded = 'true';
      // Recreate scripts explicitly so they execute only after agreement.
      for (const source of template.content.querySelectorAll('script')) {
        const script = document.createElement('script');
        for (const attr of source.attributes) script.setAttribute(attr.name, attr.value);
        script.textContent = source.textContent;
        document.head.append(script);
      }
    });
  }
  // Future embeds use an inert template: no src on an active iframe or remote thumbnail.
  document.querySelectorAll('template[data-consent-media]').forEach(template => {
    const host = document.createElement('div');
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'consent-media-button';
    button.textContent = template.dataset.consentMedia === 'carte' ? 'Afficher la carte' : 'Afficher la vidéo';
    host.append(button); template.after(host);
    button.addEventListener('click', () => {
      if (!allowed('videos')) { show(true); return; }
      host.dataset.consentMounted = 'true';
      host.replaceChildren(template.content.cloneNode(true));
    });
  });
  window.Consentement = Object.freeze({ allowed, decided, open: show });
  window.addEventListener('storage', event => { if (event.key === KEY || event.key === null) location.reload(); });
  activateStatistics();
  if (!decided() && !document.body.hasAttribute('data-consent-information')) show();
  notify();
})();
