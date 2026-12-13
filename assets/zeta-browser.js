/* Zeta Browser — accueil navigateur à l'ouverture, gros logo officiel fixe, aucune page web ouverte + affichage intégré optionnel (2026-12-13)
   À l'ouverture de Zeta, le navigateur accueille l'utilisateur :
   panneau ouvert par défaut sur sa page d'accueil Speed Dial.
   Option « Affichage intégré » dans ☰ Options, DÉSACTIVÉE par
   défaut : chaque adresse s'ouvre alors à l'extérieur, dans un
   nouvel onglet du navigateur de l'appareil (connexion GitHub
   normale). Activée par l'utilisateur : cadre intégré sandboxé,
   certains sites (GitHub…) le refusent — bouton externe ↗ fourni.
   Bouclier local : HTTPS forcé, https:// jamais affiché dans la
   barre, traqueurs retirés, schémas dangereux bloqués.
   Aucune simulation. */
(function () {
  'use strict';

  var TRACKERS = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content',
    'fbclid','gclid','dclid','msclkid','mc_cid','mc_eid','igshid','_ga','yclid','twclid'];
  var HOME = 'about:zeta-home';
  var EMBEDDED_DEFAULT = false; /* défaut : externe, aucun affichage intégré */
  var WELCOME_DEFAULT = true; /* à l'ouverture de Zeta, le navigateur accueille */
  var WELCOME_LOGO = 'assets/zeta-logo.jpg'; /* logo officiel Zeta, déjà en ligne */
  var WELCOME_NO_WEBPAGE = true; /* accueil = image fixe, aucune page web ouverte */
  function resolveEmbedded(stored) { return stored === true || stored === 'true'; }
  var QUICK = [
    ['Wikipédia','https://fr.wikipedia.org'],
    ['OpenStreetMap','https://www.openstreetmap.org'],
    ['Archive.org','https://archive.org'],
    ['Qwant','https://www.qwant.com'],
    ['DuckDuckGo','https://duckduckgo.com'],
    ['GitHub','https://github.com'],
    ['Fame Software','https://thefamecorporation.github.io/famesoftware'],
    ['OMEGA AI','https://thefamecorporation.github.io/omega-ai'],
    ['Steve Fame','https://r3rproduction.github.io/stevefame']
  ];

  function stripTrackers(u) {
    var removed = 0;
    TRACKERS.forEach(function (k) {
      if (u.searchParams.has(k)) { u.searchParams.delete(k); removed++; }
    });
    return removed;
  }

  /* Retourne {ok, url, kind:'page'|'search'|'home', warnings:[], trackersRemoved}
     ou {ok:false, error}. L'URL retournée est toujours https://,
     mais elle n'est jamais affichée avec https:// dans la barre. */
  function normalizeInput(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return { ok: false, error: 'Adresse vide.' };
    if (s === HOME) return { ok: true, url: HOME, kind: 'home', warnings: [], trackersRemoved: 0 };
    if (/^(javascript|data|file|vbscript|blob):/i.test(s)) {
      return { ok: false, error: 'Schéma bloqué par le Bouclier Zeta : ' + s.split(':')[0] + ':' };
    }
    var warnings = [];
    var looksLikeHost = (/^[^\s]+\.[a-z]{2,}([/?#].*)?$/i.test(s) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?([/?#].*)?$/.test(s) || /^localhost(:\d+)?([/?#].*)?$/i.test(s)) && s.indexOf(' ') === -1;
    var hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s);
    if (!hasScheme && !looksLikeHost) {
      return { ok: true, kind: 'search', warnings: warnings, trackersRemoved: 0,
               url: 'https://duckduckgo.com/?q=' + encodeURIComponent(s) };
    }
    var u;
    try { u = new URL(hasScheme ? s : 'https://' + s); }
    catch (e) { return { ok: false, error: 'Adresse invalide.' }; }
    if (u.protocol === 'http:') { u.protocol = 'https:'; warnings.push('HTTPS forcé.'); }
    if (u.protocol !== 'https:') return { ok: false, error: 'Protocole bloqué : ' + u.protocol };
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(u.hostname)) warnings.push('Adresse IP directe — prudence.');
    if (u.hostname.indexOf('xn--') !== -1) warnings.push('Domaine punycode (imitation possible) — prudence.');
    if (u.username || u.password) { warnings.push('Identifiants dans l\u2019adresse retirés.'); u.username=''; u.password=''; }
    var removed = stripTrackers(u);
    if (removed) warnings.push(removed + ' traqueur(s) retiré(s).');
    return { ok: true, url: u.href, kind: 'page', warnings: warnings, trackersRemoved: removed };
  }

  function displayUrl(url) { return String(url).replace(/^https:\/\//, ''); }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { normalizeInput: normalizeInput, displayUrl: displayUrl,
                       HOME: HOME, QUICK: QUICK, EMBEDDED_DEFAULT: EMBEDDED_DEFAULT,
                       resolveEmbedded: resolveEmbedded, WELCOME_DEFAULT: WELCOME_DEFAULT, WELCOME_LOGO: WELCOME_LOGO, WELCOME_NO_WEBPAGE: WELCOME_NO_WEBPAGE };
    return;
  }
  if (typeof document === 'undefined') return;

  /* ---------- UI : externe par défaut, intégré seulement si activé ---------- */
  var css = [
    '#zb-launch{position:fixed;right:14px;bottom:14px;z-index:10050;min-height:56px;padding:14px 22px;border-radius:999px;border:3px solid #f2b705;background:#0a0e11;color:#fff;font:800 17px system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 28px rgba(0,0,0,.45)}',
    '#zb-panel{position:fixed;inset:0;z-index:10060;background:#0a0e11;color:#e9eef2;display:none;flex-direction:column;font-family:system-ui,sans-serif}',
    '#zb-panel.zb-open{display:flex}',
    '#zb-bar{display:flex;gap:6px;align-items:center;padding:8px;background:#1c262e;border-bottom:1px solid #26313a;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}',
    '.zb-btn{min-height:48px;min-width:48px;border-radius:12px;border:1px solid #3a4854;background:#131a20;color:#fff;font-size:18px;cursor:pointer;padding:0 12px}',
    '.zb-btn.zb-on{border-color:#f2b705;color:#f2b705}',
    '#zb-omniform{flex:1 0 260px;display:flex;gap:6px;min-width:260px}',
    '#zb-omni{flex:1;min-height:48px;border-radius:999px;border:2px solid #3a4854;background:#0a0e11;color:#fff;padding:0 18px;font-size:16px}',
    '#zb-go{min-height:48px;padding:0 22px;border-radius:999px;border:0;background:#f2b705;color:#1a1405;font-weight:800;font-size:16px;cursor:pointer}',
    '#zb-quick{display:flex;gap:6px;padding:6px 8px;background:#131a20;overflow-x:auto}',
    '.zb-chip{min-height:40px;padding:6px 14px;border-radius:999px;border:1px solid #3a4854;background:#0a0e11;color:#e9eef2;cursor:pointer;white-space:nowrap;font-size:14px}',
    '#zb-status{padding:10px 14px;font-size:15px;background:#0f151a;color:#b7c1ca;display:none}',
    '#zb-status.zb-show{display:block}',
    '#zb-status a{color:#f2b705;font-weight:700}',
    '#zb-home{flex:1;overflow:auto;background:#0a0e11;color:#e9eef2;padding:0 18px 28px;text-align:center}',
    '#zb-welcome-logo{position:sticky;top:0;z-index:1;display:block;width:min(92vw,560px);max-height:52vh;object-fit:contain;margin:0 auto;background:#0a0e11;pointer-events:none;user-select:none}',
    '#zb-home h2{font-size:34px;margin:8px 0}',
    '#zb-home .zb-grid{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;max-width:760px;margin:20px auto}',
    '#zb-home .zb-tile{min-height:64px;padding:14px 20px;border-radius:16px;border:1px solid #3a4854;background:#131a20;color:#fff;font-size:17px;font-weight:700;cursor:pointer}',
    '#zb-menu{position:absolute;top:64px;right:0;z-index:3;background:#131a20;border:1px solid #3a4854;border-radius:0 0 0 16px;padding:14px;max-width:min(92vw,420px);max-height:80%;overflow:auto;display:none}',
    '#zb-menu.zb-show{display:block}',
    '#zb-menu h3{margin:10px 0 6px;font-size:16px;color:#f2b705}',
    '#zb-menu a{display:block;color:#e9eef2;padding:8px 4px;font-size:15px;word-break:break-all}',
    '#zb-menu button{min-height:44px;margin:4px 4px 4px 0;padding:8px 14px;border-radius:10px;border:1px solid #3a4854;background:#0a0e11;color:#fff;cursor:pointer}',
    '#zb-frame{flex:1;width:100%;border:0;background:#fff;display:none}',
    '#zb-frame.zb-show{display:block}',
    '#zb-embedded-toggle{min-height:56px;width:100%;font-size:17px;font-weight:800;border-radius:12px}',
    '#zb-embedded-toggle.zb-on{border-color:#f2b705;color:#f2b705}'
  ].join('\n');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function load(key, dflt) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : dflt; }
    catch (e) { return dflt; }
  }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

  var priv = false, lastUrl = null;
  var embedded = resolveEmbedded(load('zeta-browser-embedded', EMBEDDED_DEFAULT));
  var favs = load('zeta-browser-favs', []);
  var collections = load('zeta-browser-collections', []);
  var hist = load('zeta-browser-history', []);

  var style = el('style'); style.textContent = css; document.head.appendChild(style);

  var launch = el('button', null, '🌐 Navigateur Zeta');
  launch.id = 'zb-launch'; launch.type = 'button';
  launch.setAttribute('aria-label', 'Ouvrir le navigateur Zeta');

  var panel = el('div'); panel.id = 'zb-panel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Navigateur Zeta');

  var bar = el('div'); bar.id = 'zb-bar';
  var quick = el('div'); quick.id = 'zb-quick';
  var status = el('div'); status.id = 'zb-status'; status.setAttribute('role', 'status');
  var home = el('div'); home.id = 'zb-home';
  var menu = el('div'); menu.id = 'zb-menu';

  function btn(label, title) {
    var b = el('button', 'zb-btn', label); b.type = 'button'; b.title = title;
    b.setAttribute('aria-label', title); return b;
  }
  var bHome = btn('⌂', 'Accueil Zeta'),
      bFav = btn('★', 'Ajouter la dernière adresse aux favoris'),
      bPriv = btn('🕶', 'Navigation privée'),
      bMenu = btn('☰', 'Options, favoris et historique'),
      bClose = btn('✕', 'Fermer le navigateur Zeta');
  var form = el('form'); form.id = 'zb-omniform'; form.autocomplete = 'off';
  var omni = el('input'); omni.id = 'zb-omni'; omni.type = 'text';
  omni.inputMode = 'url'; omni.placeholder = 'Adresse du site ou recherche…';
  omni.setAttribute('aria-label', 'Barre d\u2019adresse et de recherche Zeta');
  var go = el('button', null, 'Ouvrir ↗'); go.id = 'zb-go'; go.type = 'submit';
  var suggest = el('datalist'); suggest.id = 'zb-suggest'; omni.setAttribute('list', 'zb-suggest');
  form.appendChild(omni); form.appendChild(suggest); form.appendChild(go);
  function refreshSuggest(){ suggest.innerHTML='';
    QUICK.map(function(q){return q[1];}).concat(favs, hist).slice(0,40).forEach(function(u){
      var o=el('option'); o.value=displayUrl(u); suggest.appendChild(o); }); }
  [bHome, form, bFav, bPriv, bMenu, bClose]
    .forEach(function (n) { bar.appendChild(n); });

  QUICK.forEach(function (q) {
    var c = el('button', 'zb-chip', q[0] + ' ↗'); c.type = 'button';
    c.addEventListener('click', function () { navigate(q[1]); });
    quick.appendChild(c);
  });

  var welcomeLogo = el('img'); welcomeLogo.id = 'zb-welcome-logo';
  welcomeLogo.src = WELCOME_LOGO; welcomeLogo.alt = 'Logo officiel Zeta';
  welcomeLogo.draggable = false;
  welcomeLogo.setAttribute('aria-label', 'Logo officiel Zeta');
  var homeTitle = el('h2', null, 'Bienvenue dans Zeta');
  var homeWelcome = el('p', null, 'Votre navigateur Zeta vous accueille. Tapez une adresse, lancez une recherche ou touchez un site.');
  var homeSub = el('p');
  var grid = el('div', 'zb-grid');
  QUICK.forEach(function (q) {
    var t = el('button', 'zb-tile', q[0] + ' ↗'); t.type = 'button';
    t.addEventListener('click', function () { navigate(q[1]); });
    grid.appendChild(t);
  });
  home.appendChild(welcomeLogo); home.appendChild(homeTitle); home.appendChild(homeWelcome); home.appendChild(homeSub); home.appendChild(grid);

  var frame = el('iframe'); frame.id = 'zb-frame'; frame.title = 'Page web — navigateur Zeta';
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads');
  frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  panel.appendChild(bar); panel.appendChild(quick);
  panel.appendChild(status); panel.appendChild(home); panel.appendChild(frame); panel.appendChild(menu);
  document.body.appendChild(launch); document.body.appendChild(panel);

  function refreshMode() {
    go.textContent = embedded ? 'Ouvrir' : 'Ouvrir ↗';
    homeSub.textContent = embedded
      ? 'Affichage intégré ACTIVÉ (☰ Options) : les sites s\u2019affichent dans Zeta. Certains sites (GitHub…) refusent l\u2019intégration — utilisez alors le lien externe ↗. Bouclier actif : HTTPS forcé, https:// jamais affiché, traqueurs retirés.'
      : 'Affichage intégré désactivé (défaut, ☰ Options) : chaque site s\u2019ouvre dans un nouvel onglet du navigateur de votre appareil. Bouclier actif : HTTPS forcé, https:// jamais affiché, traqueurs retirés, schémas dangereux bloqués.';
    if (!embedded) { frame.className = ''; frame.removeAttribute('src'); home.style.display = ''; }
  }
  function setEmbedded(on, announce) {
    embedded = !!on;
    save('zeta-browser-embedded', embedded);
    refreshMode();
    if (announce) say(embedded
      ? 'Affichage intégré activé : les prochains sites s\u2019afficheront dans Zeta.'
      : 'Affichage intégré désactivé : les sites s\u2019ouvriront à l\u2019extérieur ↗.');
    return embedded;
  }
  function say(msg, url) {
    status.innerHTML = '';
    if (!msg) { status.className = ''; return; }
    status.appendChild(document.createTextNode(msg));
    if (url) {
      status.appendChild(document.createTextNode(' '));
      var a = el('a', null, displayUrl(url) + ' ↗');
      a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      status.appendChild(a);
    }
    status.className = 'zb-show';
  }

  /* Ouverture externe seulement : nouvel onglet du navigateur hôte. */
  function openExternal(url) {
    var w = window.open(url, '_blank', 'noopener');
    if (w) { try { w.opener = null; } catch (e) {} return true; }
    return false;
  }

  function navigate(raw) {
    var r = normalizeInput(raw);
    if (!r.ok) { say('🛡 ' + r.error); return false; }
    if (r.kind === 'home') {
      omni.value = ''; menu.className = '';
      frame.className = ''; frame.removeAttribute('src'); home.style.display = '';
      say('Accueil Zeta — choisissez un site.');
      return true;
    }
    lastUrl = r.url;
    omni.value = displayUrl(r.url); /* https:// jamais affiché */
    if (!priv) {
      hist = hist.filter(function (h) { return h !== r.url; });
      hist.unshift(r.url); hist = hist.slice(0, 100);
      save('zeta-browser-history', hist);
    }
    refreshSuggest();
    bFav.className = 'zb-btn' + (favs.indexOf(r.url) !== -1 ? ' zb-on' : '');
    var prefix = (r.warnings.length ? '🛡 Bouclier : ' + r.warnings.join(' ') + ' ' : '')
      + (priv ? '🕶 Privé : rien n\u2019est gardé dans l\u2019historique. ' : '');
    if (embedded) {
      home.style.display = 'none';
      frame.className = 'zb-show';
      frame.src = r.url;
      say(prefix + 'Affichage intégré — si le site refuse (page blanche, ex. GitHub), ouvrez-le à l\u2019extérieur :', r.url);
      return true;
    }
    var opened = openExternal(r.url);
    if (opened) {
      say(prefix + 'Ouvert à l\u2019extérieur ↗ :', r.url);
    } else {
      say(prefix + 'Le navigateur a bloqué l\u2019ouverture automatique — touchez le lien :', r.url);
    }
    return opened;
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault(); navigate(omni.value); omni.blur();
  });
  bHome.addEventListener('click', function () { navigate(HOME); });
  bFav.addEventListener('click', function () {
    if (!lastUrl) { say('Ouvrez un site avant de l\u2019ajouter aux favoris.'); return; }
    var i = favs.indexOf(lastUrl);
    if (i === -1) { favs.unshift(lastUrl); say('★ Ajouté aux favoris :', lastUrl); }
    else { favs.splice(i, 1); say('Retiré des favoris.'); }
    save('zeta-browser-favs', favs);
    bFav.className = 'zb-btn' + (favs.indexOf(lastUrl) !== -1 ? ' zb-on' : '');
  });
  bPriv.addEventListener('click', function () {
    priv = !priv;
    bPriv.className = 'zb-btn' + (priv ? ' zb-on' : '');
    say(priv ? '🕶 Navigation privée activée : historique non gardé.'
             : 'Navigation privée désactivée.');
  });
  function openWelcome(focusBar) {
    panel.className = 'zb-open';
    menu.className = '';
    frame.className = ''; frame.removeAttribute('src'); home.style.display = '';
    refreshSuggest();
    say('Bienvenue dans Zeta — votre navigateur est prêt.');
    if (focusBar) omni.focus();
    return true;
  }
  bClose.addEventListener('click', function () { panel.className = ''; });
  launch.addEventListener('click', function () { openWelcome(true); });

  function menuLinks(title, urls, emptyMsg) {
    menu.appendChild(el('h3', null, title));
    if (!urls.length) { menu.appendChild(el('p', null, emptyMsg)); return; }
    urls.forEach(function (u) {
      var a = el('a', null, displayUrl(u) + ' ↗');
      a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.addEventListener('click', function (ev) {
        if (embedded) { ev.preventDefault(); menu.className = ''; navigate(u); }
        else { lastUrl = u; omni.value = displayUrl(u); }
      });
      menu.appendChild(a);
    });
  }
  function renderMenu() {
    menu.innerHTML = '';
    menu.appendChild(el('h3', null, '⚙ Options'));
    var tog = el('button', embedded ? 'zb-on' : '',
      'Affichage intégré : ' + (embedded ? 'ACTIVÉ — toucher pour désactiver' : 'désactivé — toucher pour activer'));
    tog.id = 'zb-embedded-toggle'; tog.type = 'button';
    tog.setAttribute('aria-pressed', embedded ? 'true' : 'false');
    tog.setAttribute('aria-label', 'Activer ou désactiver l\u2019affichage intégré');
    tog.addEventListener('click', function () { setEmbedded(!embedded, true); renderMenu(); });
    menu.appendChild(tog);
    menu.appendChild(el('p', null, embedded
      ? 'Les sites s\u2019affichent dans Zeta. Certains (GitHub…) refusent : lien externe ↗ alors fourni.'
      : 'Défaut : les sites s\u2019ouvrent à l\u2019extérieur, dans un nouvel onglet (connexion GitHub normale).'));
    menuLinks('★ Favoris', favs, 'Aucun favori pour l\u2019instant.');
    menuLinks('Historique (cet appareil)', hist.slice(0, 30), 'Historique vide.');
    menuLinks('🗂 Collection', collections, 'Collection vide.');
    menu.appendChild(el('p', null, 'Téléchargements et connexions externes : gérés par le navigateur hôte (Chrome/Edge).'));
    var clr = el('button', null, 'Effacer l\u2019historique'); clr.type = 'button';
    clr.addEventListener('click', function () {
      hist = []; save('zeta-browser-history', hist); renderMenu(); say('Historique effacé.');
    });
    menu.appendChild(clr);
  }
  bMenu.addEventListener('click', function () {
    var open = menu.className === 'zb-show';
    if (open) { menu.className = ''; } else { renderMenu(); menu.className = 'zb-show'; }
  });

  document.addEventListener('keydown', function (ev) {
    if (panel.className !== 'zb-open') return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'l') { ev.preventDefault(); omni.focus(); omni.select(); }
    if (ev.key === 'Escape') { panel.className = ''; }
  });

  refreshMode();
  if (WELCOME_DEFAULT) openWelcome(false); /* accueil dès l'ouverture de Zeta, sans clavier forcé */

  /* API publique minimale, pour tests et intégration OMEGA/Zeta */
  window.ZetaBrowser = {
    embeddedDefault: EMBEDDED_DEFAULT,
    welcomeDefault: WELCOME_DEFAULT, welcomeLogo: WELCOME_LOGO, welcomeNoWebpage: WELCOME_NO_WEBPAGE,
    openWelcome: openWelcome,
    setEmbedded: setEmbedded,
    open: function (url) { panel.className = 'zb-open'; if (url) return navigate(url); refreshSuggest(); return true; },
    navigate: navigate,
    normalizeInput: normalizeInput,
    state: function () {
      return { embedded: embedded, externalOnly: !embedded, welcomeOpen: panel.className === 'zb-open', welcomeLogo: WELCOME_LOGO, webPageOpen: frame.className === 'zb-show' && !!frame.src, private: priv, url: lastUrl,
               favorites: favs.length, history: hist.length, collections: collections.length };
    }
  };
})();
