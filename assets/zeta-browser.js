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
    '#zb-launch{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:10050;min-height:56px;padding:14px 22px;border-radius:999px;border:3px solid #19c8ff;background:#050b0e;color:#fff;font:800 17px system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 28px rgba(0,0,0,.45)}',
    '#zb-panel{position:fixed;inset:0;z-index:10060;background:#040a0d;color:#e9eef2;display:none;flex-direction:column;font-family:system-ui,sans-serif;overflow:hidden}',
    '#zb-panel.zb-open{display:flex}',
    '#zb-panel *{box-sizing:border-box}',
    '#zb-bar{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-template-areas:"brand brand brand brand brand" "form form form form form" "home fav priv menu close";gap:8px;align-items:stretch;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;background:#0d181d;border-bottom:1px solid #26313a;flex:0 0 auto}',
    '#zb-brand{grid-area:brand;display:flex;align-items:center;gap:10px;min-height:44px;min-width:0}',
    '#zb-brand img{width:72px;height:44px;object-fit:cover;border-radius:12px;border:1px solid #374f59}',
    '#zb-brand strong{font-size:24px;letter-spacing:.08em;line-height:1}',
    '#zb-brand small{display:block;color:#aec2c9;font-size:12px;letter-spacing:0;margin-top:3px;white-space:nowrap}',
    '#zb-shield{margin-left:auto;min-height:36px;display:flex;align-items:center;padding:0 12px;border:1px solid #00c98a;border-radius:999px;color:#00c98a;background:#052a24;font-size:13px;font-weight:700;white-space:nowrap}',
    '.zb-btn{min-height:60px;min-width:0;width:100%;border-radius:16px;border:1px solid #374f59;background:#122228;color:#fff;cursor:pointer;padding:6px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}',
    '.zb-btn .zb-icon{font-size:21px;line-height:1}',
    '.zb-btn .zb-label{font-size:12px;font-weight:700;line-height:1.1;white-space:nowrap}',
    '.zb-btn.zb-on{border-color:#00c98a;color:#00c98a;background:#052a24}',
    '#zb-home-btn{grid-area:home}#zb-fav-btn{grid-area:fav}#zb-priv-btn{grid-area:priv}#zb-menu-btn{grid-area:menu}#zb-close-btn{grid-area:close;color:#ff8b96}',
    '#zb-omniform{grid-area:form;display:flex;gap:8px;min-width:0;width:100%}',
    '#zb-omni{flex:1 1 auto;min-width:0;min-height:52px;border-radius:999px;border:2px solid #19c8ff;background:#050c10;color:#fff;padding:0 18px;font-size:16px}',
    '#zb-go{flex:0 0 auto;min-height:52px;padding:0 20px;border-radius:999px;border:0;background:#00c98a;color:#021914;font-weight:800;font-size:16px;cursor:pointer}',
    '#zb-quick{display:none}',
    '#zb-privacy{flex:0 0 auto;margin:10px 12px 0;padding:10px 12px;border:1px solid #374f59;border-radius:16px;background:#081419;color:#aec2c9;font-size:13px;text-align:center}',
    '#zb-status{flex:0 0 auto;margin:8px 12px 0;padding:10px 12px;border-radius:14px;font-size:14px;background:#0f1c22;color:#d7e3e8;display:none;overflow-wrap:anywhere}',
    '#zb-status.zb-show{display:block}',
    '#zb-status a{color:#19c8ff;font-weight:700}',
    '#zb-home{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;background:#040a0d;color:#e9eef2;padding:14px 14px calc(28px + env(safe-area-inset-bottom));text-align:left;-webkit-overflow-scrolling:touch}',
    '#zb-hero{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:16px;align-items:center;max-width:980px;margin:0 auto;padding:16px;border:1px solid #374f59;border-radius:24px;background:#050e12}',
    '#zb-welcome-logo{display:block;width:100%;height:190px;object-fit:cover;border-radius:18px;background:#0a0e11;pointer-events:none;user-select:none}',
    '#zb-home h2{font-size:clamp(28px,8vw,44px);line-height:1.05;margin:0 0 12px}',
    '#zb-home p{color:#aec2c9;line-height:1.45}',
    '#zb-home-sub{max-width:980px;margin:12px auto 0;font-size:13px}',
    '.zb-section{max-width:980px;margin:24px auto 0}',
    '.zb-section-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:0 0 10px}',
    '.zb-section-head h3{margin:0;font-size:22px}',
    '.zb-section-head span{color:#00c98a;font-size:13px;font-weight:700;white-space:nowrap}',
    '#zb-home .zb-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}',
    '#zb-home .zb-tile{min-height:58px;min-width:0;padding:10px 8px;border-radius:16px;border:1px solid #374f59;background:#0d181d;color:#fff;font-size:15px;font-weight:700;cursor:pointer;overflow-wrap:anywhere}',
    '.zb-options-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
    '.zb-option{min-height:58px;min-width:0;padding:10px 14px;border-radius:16px;border:1px solid #374f59;background:#0d181d;color:#fff;font-size:15px;font-weight:700;cursor:pointer;text-align:left;overflow-wrap:anywhere}',
    '.zb-option-wide{grid-column:1/-1;border-color:#19c8ff}',
    '#zb-menu{position:absolute;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:3;background:#0d181d;border:1px solid #374f59;border-radius:24px;padding:16px;max-height:min(72dvh,720px);overflow-y:auto;overflow-x:hidden;display:none;box-shadow:0 18px 50px rgba(0,0,0,.55)}',
    '#zb-menu.zb-show{display:block}',
    '#zb-menu h3{margin:14px 0 8px;font-size:17px;color:#19c8ff}',
    '#zb-menu h3:first-child{margin-top:0}',
    '#zb-menu a{display:flex;align-items:center;min-height:48px;color:#e9eef2;padding:8px 10px;border-radius:12px;font-size:15px;overflow-wrap:anywhere}',
    '#zb-menu button{min-height:52px;width:100%;margin:4px 0;padding:10px 14px;border-radius:14px;border:1px solid #374f59;background:#050b0e;color:#fff;cursor:pointer;font-weight:700}',
    '#zb-frame{flex:1 1 auto;min-height:0;width:100%;border:0;background:#fff;display:none}',
    '#zb-frame.zb-show{display:block}',
    '#zb-embedded-toggle{min-height:58px;width:100%;font-size:16px;font-weight:800;border-radius:16px}',
    '#zb-embedded-toggle.zb-on{border-color:#00c98a;color:#00c98a}',
    '#zb-panel button:focus-visible,#zb-panel a:focus-visible,#zb-omni:focus-visible{outline:3px solid #19c8ff;outline-offset:2px}',
    '@media (max-width:430px){#zb-bar{gap:6px;padding-left:10px;padding-right:10px}#zb-brand img{width:62px}#zb-shield{padding:0 9px;font-size:12px}#zb-go{padding:0 15px}.zb-btn .zb-label{font-size:11px}#zb-hero{gap:12px;padding:12px}#zb-welcome-logo{height:150px}#zb-home .zb-tile{font-size:13px;padding:8px 5px}.zb-option{font-size:14px;padding:10px 11px}}',
    '@media (max-height:700px){#zb-brand{min-height:38px}#zb-brand img{height:38px}#zb-welcome-logo{height:128px}.zb-btn{min-height:54px}}',
    '@media (prefers-reduced-motion:reduce){#zb-panel *{scroll-behavior:auto!important;transition:none!important;animation:none!important}}'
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
  var brand = el('div'); brand.id = 'zb-brand';
  var brandLogo = el('img'); brandLogo.src = WELCOME_LOGO; brandLogo.alt = '';
  brandLogo.setAttribute('aria-hidden', 'true');
  var brandText = el('div');
  brandText.appendChild(el('strong', null, 'ZETA'));
  brandText.appendChild(el('small', null, 'Navigateur sécurisé'));
  var shield = el('span', null, '● Bouclier actif'); shield.id = 'zb-shield';
  brand.appendChild(brandLogo); brand.appendChild(brandText); brand.appendChild(shield);
  var quick = el('div'); quick.id = 'zb-quick'; quick.setAttribute('aria-hidden', 'true');
  var privacy = el('div', null, 'Navigation privée désactivée • HTTPS forcé • traqueurs retirés');
  privacy.id = 'zb-privacy'; privacy.setAttribute('role', 'status');
  var status = el('div'); status.id = 'zb-status'; status.setAttribute('role', 'status');
  var home = el('div'); home.id = 'zb-home';
  var menu = el('div'); menu.id = 'zb-menu';

  function btn(icon, label, title, id) {
    var b = el('button', 'zb-btn'); b.type = 'button'; b.title = title; b.id = id;
    b.setAttribute('aria-label', title);
    b.appendChild(el('span', 'zb-icon', icon));
    b.appendChild(el('span', 'zb-label', label));
    return b;
  }
  var bHome = btn('⌂', 'Accueil', 'Accueil Zeta', 'zb-home-btn'),
      bFav = btn('★', 'Favori', 'Ajouter la dernière adresse aux favoris', 'zb-fav-btn'),
      bPriv = btn('◉', 'Privé', 'Navigation privée', 'zb-priv-btn'),
      bMenu = btn('☰', 'Options', 'Options, favoris et historique', 'zb-menu-btn'),
      bClose = btn('✕', 'Fermer', 'Fermer le navigateur Zeta', 'zb-close-btn');
  bPriv.setAttribute('aria-pressed', 'false');
  bMenu.setAttribute('aria-expanded', 'false');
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
  [brand, form, bHome, bFav, bPriv, bMenu, bClose]
    .forEach(function (n) { bar.appendChild(n); });

  var welcomeLogo = el('img'); welcomeLogo.id = 'zb-welcome-logo';
  welcomeLogo.src = WELCOME_LOGO; welcomeLogo.alt = 'Logo officiel Zeta';
  welcomeLogo.draggable = false;
  welcomeLogo.setAttribute('aria-label', 'Logo officiel Zeta');
  var hero = el('section'); hero.id = 'zb-hero';
  var heroText = el('div');
  var homeTitle = el('h2', null, 'Bienvenue dans Zeta');
  var homeWelcome = el('p', null, 'Tapez une adresse, lancez une recherche ou touchez un site.');
  heroText.appendChild(homeTitle); heroText.appendChild(homeWelcome);
  hero.appendChild(welcomeLogo); hero.appendChild(heroText);
  var homeSub = el('p'); homeSub.id = 'zb-home-sub';
  var quickSection = el('section', 'zb-section');
  var quickHead = el('div', 'zb-section-head');
  quickHead.appendChild(el('h3', null, 'Sites rapides'));
  quickHead.appendChild(el('span', null, QUICK.length + ' / ' + QUICK.length + ' visibles'));
  var grid = el('div', 'zb-grid');
  QUICK.forEach(function (q) {
    var t = el('button', 'zb-tile', q[0] + ' ↗'); t.type = 'button';
    t.addEventListener('click', function () { navigate(q[1]); });
    grid.appendChild(t);
  });
  quickSection.appendChild(quickHead); quickSection.appendChild(grid);
  var optionsSection = el('section', 'zb-section');
  var optionsHead = el('div', 'zb-section-head');
  optionsHead.appendChild(el('h3', null, 'Options'));
  optionsHead.appendChild(el('span', null, 'tous affichés'));
  var optionsGrid = el('div', 'zb-options-grid');
  var homeEmbedded = el('button', 'zb-option zb-option-wide'); homeEmbedded.type = 'button';
  homeEmbedded.id = 'zb-home-embedded-toggle';
  var homeFavs = el('button', 'zb-option', '★ Favoris'); homeFavs.type = 'button';
  var homeHist = el('button', 'zb-option', '◷ Historique'); homeHist.type = 'button';
  var homeCollection = el('button', 'zb-option', '▦ Collection'); homeCollection.type = 'button';
  var homeClear = el('button', 'zb-option', '✕ Effacer l’historique'); homeClear.type = 'button';
  [homeEmbedded, homeFavs, homeHist, homeCollection, homeClear]
    .forEach(function (n) { optionsGrid.appendChild(n); });
  optionsSection.appendChild(optionsHead); optionsSection.appendChild(optionsGrid);
  home.appendChild(hero); home.appendChild(homeSub);
  home.appendChild(quickSection); home.appendChild(optionsSection);

  var frame = el('iframe'); frame.id = 'zb-frame'; frame.title = 'Page web — navigateur Zeta';
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads');
  frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  panel.appendChild(bar); panel.appendChild(privacy);
  panel.appendChild(status); panel.appendChild(home); panel.appendChild(frame); panel.appendChild(menu);
  document.body.appendChild(launch); document.body.appendChild(panel);

  function refreshMode() {
    go.textContent = embedded ? 'Ouvrir' : 'Ouvrir ↗';
    homeEmbedded.textContent = 'Affichage intégré : ' + (embedded ? 'ACTIVÉ' : 'DÉSACTIVÉ');
    homeEmbedded.setAttribute('aria-pressed', embedded ? 'true' : 'false');
    privacy.textContent = (priv ? 'Navigation privée activée' : 'Navigation privée désactivée')
      + ' • HTTPS forcé • traqueurs retirés';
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
      omni.value = ''; closeMenu();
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
    bPriv.setAttribute('aria-pressed', priv ? 'true' : 'false');
    refreshMode();
    say(priv ? '🕶 Navigation privée activée : historique non gardé.'
             : 'Navigation privée désactivée.');
  });
  function openWelcome(focusBar) {
    panel.className = 'zb-open';
    closeMenu();
    frame.className = ''; frame.removeAttribute('src'); home.style.display = '';
    refreshSuggest();
    say('Bienvenue dans Zeta — votre navigateur est prêt.');
    if (focusBar) omni.focus();
    return true;
  }
  bClose.addEventListener('click', function () { panel.className = ''; });
  launch.addEventListener('click', function () { openWelcome(true); });

  function menuLinks(title, urls, emptyMsg, id) {
    var heading = el('h3', null, title); if (id) heading.id = id;
    menu.appendChild(heading);
    if (!urls.length) { menu.appendChild(el('p', null, emptyMsg)); return; }
    urls.forEach(function (u) {
      var a = el('a', null, displayUrl(u) + ' ↗');
      a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.addEventListener('click', function (ev) {
        if (embedded) { ev.preventDefault(); closeMenu(); navigate(u); }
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
    menuLinks('★ Favoris', favs, 'Aucun favori pour l\u2019instant.', 'zb-menu-favorites');
    menuLinks('Historique (cet appareil)', hist.slice(0, 30), 'Historique vide.', 'zb-menu-history');
    menuLinks('🗂 Collection', collections, 'Collection vide.', 'zb-menu-collection');
    menu.appendChild(el('p', null, 'Téléchargements et connexions externes : gérés par le navigateur hôte (Chrome/Edge).'));
    var clr = el('button', null, 'Effacer l\u2019historique'); clr.type = 'button';
    clr.addEventListener('click', function () {
      hist = []; save('zeta-browser-history', hist); renderMenu(); say('Historique effacé.');
    });
    menu.appendChild(clr);
  }
  function closeMenu() {
    menu.className = '';
    bMenu.setAttribute('aria-expanded', 'false');
  }
  function openMenu(sectionId) {
    renderMenu();
    menu.className = 'zb-show';
    bMenu.setAttribute('aria-expanded', 'true');
    if (sectionId) {
      var target = document.getElementById(sectionId);
      if (target) target.scrollIntoView({ block: 'start' });
    }
  }
  bMenu.addEventListener('click', function () {
    if (menu.className === 'zb-show') closeMenu(); else openMenu();
  });
  homeEmbedded.addEventListener('click', function () {
    setEmbedded(!embedded, true);
  });
  homeFavs.addEventListener('click', function () { openMenu('zb-menu-favorites'); });
  homeHist.addEventListener('click', function () { openMenu('zb-menu-history'); });
  homeCollection.addEventListener('click', function () { openMenu('zb-menu-collection'); });
  homeClear.addEventListener('click', function () {
    hist = []; save('zeta-browser-history', hist); refreshSuggest(); say('Historique effacé.');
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
