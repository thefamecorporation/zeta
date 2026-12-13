/* Zeta Browser — navigateur intégré réel (staging, 2026-12-12)
   Navigation dans la page via iframe sandboxée. Bouclier local :
   HTTPS forcé, traqueurs retirés, schémas dangereux bloqués.
   Limite honnête : certains sites refusent l'affichage intégré
   (X-Frame-Options / CSP frame-ancestors) — bouton « Ouvrir à
   l'extérieur » toujours disponible. Aucune simulation. */
(function () {
  'use strict';

  var TRACKERS = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content',
    'fbclid','gclid','dclid','msclkid','mc_cid','mc_eid','igshid','_ga','yclid','twclid'];
  var HOME = 'about:zeta-home';
  var QUICK = [
    ['Wikipédia','https://fr.wikipedia.org'],
    ['OpenStreetMap','https://www.openstreetmap.org'],
    ['Archive.org','https://archive.org'],
    ['Qwant','https://www.qwant.com'],
    ['DuckDuckGo','https://duckduckgo.com'],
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
     ou {ok:false, error} */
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

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { normalizeInput: normalizeInput, HOME: HOME, QUICK: QUICK };
    return;
  }
  if (typeof document === 'undefined') return;

  /* ---------- UI ---------- */
  var css = [
    '#zb-launch{position:fixed;right:14px;bottom:14px;z-index:10050;min-height:56px;padding:14px 22px;border-radius:999px;border:3px solid #f2b705;background:#0a0e11;color:#fff;font:800 17px system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 28px rgba(0,0,0,.45)}',
    '#zb-panel{position:fixed;inset:0;z-index:10060;background:#0a0e11;color:#e9eef2;display:none;flex-direction:column;font-family:system-ui,sans-serif}',
    '#zb-panel.zb-open{display:flex}',
    '#zb-tabs{display:flex;gap:4px;align-items:flex-end;padding:8px 8px 0;background:#060809;overflow-x:auto}',
    '.zb-tab{display:flex;align-items:center;gap:8px;max-width:220px;padding:10px 12px;border-radius:10px 10px 0 0;background:#131a20;color:#b7c1ca;border:1px solid #26313a;border-bottom:0;cursor:pointer;white-space:nowrap;overflow:hidden;font-size:14px}',
    '.zb-tab.zb-active{background:#1c262e;color:#fff;font-weight:700}',
    '.zb-tab .zb-x{border:0;background:transparent;color:inherit;font-size:16px;cursor:pointer;padding:2px 4px}',
    '#zb-newtab{min-height:40px;min-width:44px;border-radius:10px;border:1px solid #26313a;background:#131a20;color:#f2b705;font-size:20px;font-weight:800;cursor:pointer}',
    '#zb-bar{display:flex;gap:6px;align-items:center;padding:8px;background:#1c262e;border-bottom:1px solid #26313a;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}',
    '.zb-btn{min-height:48px;min-width:48px;border-radius:12px;border:1px solid #3a4854;background:#131a20;color:#fff;font-size:18px;cursor:pointer;padding:0 12px}',
    '.zb-btn:disabled{opacity:.35;cursor:default}',
    '.zb-btn.zb-on{border-color:#f2b705;color:#f2b705}',
    '#zb-omniform{flex:1 0 260px;display:flex;gap:6px;min-width:260px}',
    '#zb-omni{flex:1;min-height:48px;border-radius:999px;border:2px solid #3a4854;background:#0a0e11;color:#fff;padding:0 18px;font-size:16px}',
    '#zb-go{min-height:48px;padding:0 22px;border-radius:999px;border:0;background:#f2b705;color:#1a1405;font-weight:800;font-size:16px;cursor:pointer}',
    '#zb-quick{display:flex;gap:6px;padding:6px 8px;background:#131a20;overflow-x:auto}',
    '.zb-chip{min-height:40px;padding:6px 14px;border-radius:999px;border:1px solid #3a4854;background:#0a0e11;color:#e9eef2;cursor:pointer;white-space:nowrap;font-size:14px}',
    '#zb-status{padding:6px 12px;font-size:14px;background:#0f151a;color:#b7c1ca;display:none}',
    '#zb-status.zb-show{display:block}',
    '#zb-view{flex:1;position:relative;background:#fff}',
    '#zb-frame{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}',
    '#zb-home{position:absolute;inset:0;overflow:auto;background:#0a0e11;color:#e9eef2;padding:28px 18px;text-align:center}',
    '#zb-home h2{font-size:34px;margin:8px 0}',
    '#zb-home .zb-grid{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;max-width:760px;margin:20px auto}',
    '#zb-home .zb-tile{min-height:64px;padding:14px 20px;border-radius:16px;border:1px solid #3a4854;background:#131a20;color:#fff;font-size:17px;font-weight:700;cursor:pointer}',
    '#zb-spin{display:none;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-size:44px;font-weight:900;color:#f2b705;z-index:2;animation:zbrot 1s linear infinite}',
    '@keyframes zbrot{to{transform:translate(-50%,-50%) rotate(360deg)}}',
    '#zb-menu{position:absolute;top:0;right:0;z-index:3;background:#131a20;border:1px solid #3a4854;border-radius:0 0 0 16px;padding:14px;max-width:min(92vw,420px);max-height:80%;overflow:auto;display:none}',
    '#zb-menu.zb-show{display:block}',
    '#zb-menu h3{margin:10px 0 6px;font-size:16px;color:#f2b705}',
    '#zb-menu a{display:block;color:#e9eef2;padding:8px 4px;font-size:15px;word-break:break-all}',
    '#zb-side{position:absolute;top:0;left:0;bottom:0;z-index:4;width:64px;background:#060809;border-right:1px solid #26313a;display:none;flex-direction:column;align-items:center;padding:10px 0;gap:10px}',
    '#zb-side.zb-show{display:flex}',
    '.zb-side-btn{width:48px;height:48px;border-radius:14px;border:1px solid #3a4854;background:#131a20;color:#fff;font-size:20px;cursor:pointer}',
    '#zb-panel.zb-light{background:#eceff1;color:#131920}',
    '#zb-panel.zb-light #zb-bar,#zb-panel.zb-light #zb-quick{background:#dde3e7}',
    '#zb-panel.zb-light #zb-home{background:#eceff1;color:#131920}',
    '.zb-tab.zb-pinned{border-color:#f2b705}',
    '#zb-ws{min-height:48px;border-radius:12px;border:1px solid #3a4854;background:#131a20;color:#fff;padding:0 8px;font-size:15px}',
    '#zb-panel.zb-vertical #zb-tabs{flex-direction:column;align-items:stretch;position:absolute;left:0;top:0;bottom:0;width:210px;z-index:5;padding:10px;overflow-y:auto}',
    '#zb-panel.zb-vertical .zb-tab{max-width:none;border-radius:10px}',
    '#zb-split{position:absolute;top:0;right:0;bottom:0;width:50%;border:0;border-left:3px solid #f2b705;background:#fff;display:none;z-index:2}',
    '#zb-split.zb-show{display:block}',
    '.zb-dot{display:inline-block;width:11px;height:11px;border-radius:50%;flex:none}',
    '#zb-menu button{min-height:44px;margin:4px 4px 4px 0;padding:8px 14px;border-radius:10px;border:1px solid #3a4854;background:#0a0e11;color:#fff;cursor:pointer}'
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

  var tabs = [], active = -1, priv = false, zoom = 1, closed = [], workspace = 'Principal';
  var WORKSPACES = ['Principal','Travail','Musique','Fame'];
  var favs = load('zeta-browser-favs', []);
  var collections = load('zeta-browser-collections', []);
  var hist = load('zeta-browser-history', []);

  var style = el('style'); style.textContent = css; document.head.appendChild(style);

  var launch = el('button', null, '🌐 Navigateur Zeta');
  launch.id = 'zb-launch'; launch.type = 'button';
  launch.setAttribute('aria-label', 'Ouvrir le navigateur Zeta');

  var panel = el('div'); panel.id = 'zb-panel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Navigateur Zeta');

  var tabstrip = el('div'); tabstrip.id = 'zb-tabs';
  var bar = el('div'); bar.id = 'zb-bar';
  var quick = el('div'); quick.id = 'zb-quick';
  var status = el('div'); status.id = 'zb-status'; status.setAttribute('role', 'status');
  var view = el('div'); view.id = 'zb-view';
  var spin = el('div', null, 'Z'); spin.id = 'zb-spin';
  var frame = el('iframe'); frame.id = 'zb-frame'; frame.title = 'Page web — navigateur Zeta';
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads');
  frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  var home = el('div'); home.id = 'zb-home';
  var menu = el('div'); menu.id = 'zb-menu';

  function btn(label, title) {
    var b = el('button', 'zb-btn', label); b.type = 'button'; b.title = title;
    b.setAttribute('aria-label', title); return b;
  }
  var bBack = btn('←', 'Retour'), bFwd = btn('→', 'Suivant'),
      bReload = btn('⟳', 'Recharger'), bHome = btn('⌂', 'Accueil Zeta'),
      bFav = btn('★', 'Ajouter aux favoris'), bPriv = btn('🕶', 'Navigation privée'),
      bExt = btn('↗', 'Ouvrir à l\u2019extérieur (nouvel onglet du navigateur)'),
      bMenu = btn('☰', 'Favoris et historique'),
      bClose = btn('✕', 'Fermer le navigateur Zeta'),
      bSide = btn('▦', 'Barre latérale Zeta'), bPin = btn('📌', 'Épingler l\u2019onglet'),
      bRestore = btn('↩', 'Rouvrir l\u2019onglet fermé'), bTheme = btn('◐', 'Thème sombre / clair'),
      bVert = btn('⇕', 'Onglets verticaux (modèle Edge)'), bSplit = btn('◧', 'Écran partagé (modèle Edge)'),
      bGroup = btn('●', 'Groupe d\u2019onglet coloré (modèle Chrome)'), bColl = btn('🗂', 'Ajouter à la collection (modèle Edge)');
  var form = el('form'); form.id = 'zb-omniform'; form.autocomplete = 'off';
  var omni = el('input'); omni.id = 'zb-omni'; omni.type = 'text';
  omni.inputMode = 'url'; omni.placeholder = 'Adresse du site ou recherche…';
  omni.setAttribute('aria-label', 'Barre d\u2019adresse et de recherche Zeta');
  var go = el('button', null, 'Aller'); go.id = 'zb-go'; go.type = 'submit';
  var suggest = el('datalist'); suggest.id = 'zb-suggest'; omni.setAttribute('list', 'zb-suggest');
  form.appendChild(omni); form.appendChild(suggest); form.appendChild(go);
  function refreshSuggest(){ suggest.innerHTML='';
    QUICK.map(function(q){return q[1];}).concat(favs, hist).slice(0,40).forEach(function(u){
      var o=el('option'); o.value=u.replace(/^https:\/\//,''); suggest.appendChild(o); }); }
  var wsSel = el('select'); wsSel.id = 'zb-ws'; wsSel.setAttribute('aria-label','Espace de travail');
  WORKSPACES.forEach(function(w){ var o=el('option',null,w); o.value=w; wsSel.appendChild(o); });
  wsSel.addEventListener('change', function(){ workspace = wsSel.value; say('Espace de travail : ' + workspace); renderTabs(); });
  [bSide, bBack, bFwd, bReload, bHome, form, bFav, bPin, bRestore, bTheme, bVert, bSplit, bGroup, bColl, bPriv, bExt, bMenu, bClose, wsSel]
    .forEach(function (n) { bar.appendChild(n); });

  QUICK.forEach(function (q) {
    var c = el('button', 'zb-chip', q[0]); c.type = 'button';
    c.addEventListener('click', function () { navigate(q[1]); });
    quick.appendChild(c);
  });

  var homeTitle = el('h2', null, 'Zeta — Speed Dial');
  var homeSub = el('p', null, 'Le navigateur sécurisé de Fame Software. Bouclier actif : HTTPS forcé, traqueurs retirés, schémas dangereux bloqués. Certains sites refusent l\u2019affichage intégré — utilisez alors ↗ pour les ouvrir à l\u2019extérieur.');
  var grid = el('div', 'zb-grid');
  QUICK.forEach(function (q) {
    var t = el('button', 'zb-tile', q[0]); t.type = 'button';
    t.addEventListener('click', function () { navigate(q[1]); });
    grid.appendChild(t);
  });
  home.appendChild(homeTitle); home.appendChild(homeSub); home.appendChild(grid);

  var side = el('div'); side.id = 'zb-side';
  [['⌂','Accueil / Speed Dial',function(){navigate(HOME);}],
   ['★','Favoris',function(){renderMenu();menu.className='zb-show';}],
   ['🕘','Historique',function(){renderMenu();menu.className='zb-show';}],
   ['Ω','OMEGA AI',function(){navigate('https://thefamecorporation.github.io/omega-ai');}],
   ['🎵','Steve Fame',function(){navigate('https://r3rproduction.github.io/stevefame');}],
   ['🛡','Bouclier : HTTPS forcé, traqueurs retirés',function(){say('🛡 Bouclier Zeta actif : HTTPS toujours forcé, https:// jamais affiché, traqueurs retirés, schémas dangereux bloqués. Aucun VPN simulé.');}]
  ].forEach(function(it){ var b=el('button','zb-side-btn',it[0]); b.type='button'; b.title=it[1]; b.setAttribute('aria-label',it[1]); b.addEventListener('click',it[2]); side.appendChild(b); });
  var split = el('iframe'); split.id='zb-split'; split.title='Écran partagé Zeta';
  split.setAttribute('sandbox', frame.getAttribute('sandbox'));
  split.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
  view.appendChild(side); view.appendChild(frame); view.appendChild(split); view.appendChild(home); view.appendChild(spin); view.appendChild(menu);
  panel.appendChild(tabstrip); panel.appendChild(bar); panel.appendChild(quick);
  panel.appendChild(status); panel.appendChild(view);
  document.body.appendChild(launch); document.body.appendChild(panel);

  function say(msg) {
    status.textContent = msg || '';
    status.className = msg ? 'zb-show' : '';
  }
  function cur() { return tabs[active]; }

  function renderTabs() {
    tabstrip.innerHTML = '';
    tabs.forEach(function (t, i) {
      if (t.ws && t.ws !== workspace && i !== active) return;
      var d = el('div', 'zb-tab' + (i === active ? ' zb-active' : '') + (t.pinned ? ' zb-pinned' : ''));
      var label = el('span', null, (t.pinned ? '📌 ' : '') + (t.title || 'Nouvel onglet'));
      var x = el('button', 'zb-x', '✕'); x.type = 'button';
      x.setAttribute('aria-label', 'Fermer l\u2019onglet');
      x.addEventListener('click', function (ev) { ev.stopPropagation(); closeTab(i); });
      if (t.group) { var dot=el('span','zb-dot'); dot.style.background=t.group; d.appendChild(dot); }
      d.appendChild(label); d.appendChild(x);
      d.addEventListener('click', function () { active = i; show(); });
      tabstrip.appendChild(d);
    });
    var nt = el('button', null, '+'); nt.id = 'zb-newtab'; nt.type = 'button';
    nt.title = 'Nouvel onglet'; nt.setAttribute('aria-label', 'Nouvel onglet');
    nt.addEventListener('click', function () { newTab(HOME); });
    tabstrip.appendChild(nt);
  }

  function show() {
    var t = cur(); if (!t) return;
    renderTabs();
    var url = t.stack[t.pos];
    omni.value = url === HOME ? '' : url.replace(/^https:\/\//, ''); /* https:// jamais affiché */
    bBack.disabled = t.pos <= 0;
    bFwd.disabled = t.pos >= t.stack.length - 1;
    bPriv.className = 'zb-btn' + (priv ? ' zb-on' : '');
    if (url === HOME) {
      home.style.display = 'block'; frame.style.display = 'none';
      spin.style.display = 'none';
    } else {
      home.style.display = 'none'; frame.style.display = 'block';
      if (frame.getAttribute('data-zb-url') !== url) {
        spin.style.display = 'block';
        frame.setAttribute('data-zb-url', url);
        frame.src = url;
      }
    }
    refreshSuggest();
    bFav.className = 'zb-btn' + (favs.indexOf(url) !== -1 ? ' zb-on' : '');
  }

  function navigate(raw) {
    var r = normalizeInput(raw);
    if (!r.ok) { say('🛡 ' + r.error); return false; }
    var t = cur(); if (!t) { newTab(r.url); return true; }
    t.stack = t.stack.slice(0, t.pos + 1);
    t.stack.push(r.url); t.pos++;
    t.title = r.kind === 'home' ? 'Accueil Zeta'
      : r.kind === 'search' ? 'Recherche'
      : new URL(r.url).hostname;
    if (!priv && r.kind !== 'home') {
      hist = hist.filter(function (h) { return h !== r.url; });
      hist.unshift(r.url); hist = hist.slice(0, 100);
      save('zeta-browser-history', hist);
    }
    say(r.warnings.length ? '🛡 Bouclier : ' + r.warnings.join(' ')
      : (priv ? '🕶 Privé : rien n\u2019est gardé dans l\u2019historique.' : ''));
    show();
    return true;
  }

  function newTab(url) {
    tabs.push({ stack: [HOME], pos: 0, title: 'Accueil Zeta', ws: workspace, pinned: false });
    active = tabs.length - 1;
    if (url && url !== HOME) navigate(url); else show();
  }
  function closeTab(i) {
    if (tabs[i] && tabs[i].pinned) { say('📌 Onglet épinglé : désépinglez-le avant de le fermer.'); return; }
    if (tabs[i]) closed.push(tabs[i]);
    tabs.splice(i, 1);
    if (!tabs.length) { newTab(HOME); return; }
    if (active >= tabs.length) active = tabs.length - 1;
    frame.removeAttribute('data-zb-url');
    show();
  }

  frame.addEventListener('load', function () {
    spin.style.display = 'none';
    var t = cur();
    if (t && t.stack[t.pos] !== HOME) {
      say((priv ? '🕶 Privé. ' : '') +
        'Page chargée dans Zeta. Si elle reste blanche, le site refuse l\u2019affichage intégré : touchez ↗.');
    }
  });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault(); navigate(omni.value); omni.blur();
  });
  bBack.addEventListener('click', function () { var t = cur(); if (t && t.pos > 0) { t.pos--; show(); } });
  bFwd.addEventListener('click', function () { var t = cur(); if (t && t.pos < t.stack.length - 1) { t.pos++; show(); } });
  bReload.addEventListener('click', function () {
    var t = cur(); if (!t) return;
    if (t.stack[t.pos] === HOME) { show(); return; }
    spin.style.display = 'block';
    frame.src = t.stack[t.pos];
  });
  bHome.addEventListener('click', function () { navigate(HOME); });
  bFav.addEventListener('click', function () {
    var t = cur(); if (!t) return;
    var url = t.stack[t.pos];
    if (url === HOME) { say('Ouvrez un site avant de l\u2019ajouter aux favoris.'); return; }
    var i = favs.indexOf(url);
    if (i === -1) { favs.unshift(url); say('★ Ajouté aux favoris.'); }
    else { favs.splice(i, 1); say('Retiré des favoris.'); }
    save('zeta-browser-favs', favs); show();
  });
  bPriv.addEventListener('click', function () {
    priv = !priv;
    say(priv ? '🕶 Navigation privée activée : historique non gardé.'
             : 'Navigation privée désactivée.');
    show();
  });
  bExt.addEventListener('click', function () {
    var t = cur(); if (!t) return;
    var url = t.stack[t.pos];
    if (url === HOME) { say('Ouvrez un site avant de l\u2019ouvrir à l\u2019extérieur.'); return; }
    window.open(url, '_blank', 'noopener');
  });
  bSide.addEventListener('click', function(){ side.className = side.className==='zb-show' ? '' : 'zb-show'; });
  bPin.addEventListener('click', function(){ var t=cur(); if(!t) return; t.pinned=!t.pinned; say(t.pinned?'📌 Onglet épinglé.':'Onglet désépinglé.'); show(); });
  bRestore.addEventListener('click', function(){ var t=closed.pop(); if(!t){say('Aucun onglet fermé à rouvrir.');return;} tabs.push(t); active=tabs.length-1; frame.removeAttribute('data-zb-url'); show(); });
  bTheme.addEventListener('click', function(){ panel.classList.toggle('zb-light'); say(panel.classList.contains('zb-light')?'Thème clair.':'Thème sombre.'); });
  bVert.addEventListener('click', function(){ panel.classList.toggle('zb-vertical'); say(panel.classList.contains('zb-vertical')?'Onglets verticaux activés.':'Onglets horizontaux.'); });
  bSplit.addEventListener('click', function(){
    if (split.className==='zb-show') { split.className=''; say('Écran partagé fermé.'); return; }
    var addr = window.prompt('Adresse du 2e écran (HTTPS forcé) :', 'fr.wikipedia.org');
    if (!addr) return; var r = normalizeInput(addr);
    if (!r.ok) { say('🛡 ' + r.error); return; }
    split.src = r.url; split.className='zb-show';
    say('◧ Écran partagé : ' + r.url.replace(/^https:\/\//,''));
  });
  var GROUP_COLORS = ['#f2b705','#3ecf82','#4da3ff','#ff7a6e','#c792ff',null];
  bGroup.addEventListener('click', function(){ var t=cur(); if(!t) return;
    var i = GROUP_COLORS.indexOf(t.group || null);
    t.group = GROUP_COLORS[(i+1) % GROUP_COLORS.length];
    say(t.group ? '● Groupe coloré appliqué à l\u2019onglet.' : 'Groupe retiré.'); show(); });
  bColl.addEventListener('click', function(){ var t=cur(); if(!t) return; var url=t.stack[t.pos];
    if (url===HOME) { say('Ouvrez un site avant de l\u2019ajouter à la collection.'); return; }
    if (collections.indexOf(url)===-1) collections.unshift(url);
    save('zeta-browser-collections', collections);
    say('🗂 Ajouté à la collection (' + collections.length + ').'); });
  bClose.addEventListener('click', function () { panel.className = ''; });
  launch.addEventListener('click', function () {
    panel.className = 'zb-open';
    if (!tabs.length) newTab(HOME); else show();
    omni.focus();
  });

  function renderMenu() {
    menu.innerHTML = '';
    var h0 = el('h3', null, 'Rechercher un onglet'); menu.appendChild(h0);
    var ts = el('input'); ts.type='text'; ts.placeholder='Nom du site…'; ts.style.cssText='width:100%;min-height:44px;font-size:16px;border-radius:10px;padding:0 12px';
    var tres = el('div'); menu.appendChild(ts); menu.appendChild(tres);
    ts.addEventListener('input', function(){ tres.innerHTML=''; var q=ts.value.toLowerCase(); if(!q) return;
      tabs.forEach(function(t,i){ var u=t.stack[t.pos]; if((t.title+' '+u).toLowerCase().indexOf(q)!==-1){
        var a=el('a',null,t.title+' — '+u.replace(/^https:\/\//,'')); a.href='#';
        a.addEventListener('click',function(ev){ev.preventDefault();menu.className='';active=i;frame.removeAttribute('data-zb-url');show();});
        tres.appendChild(a); }}); });
    var h1 = el('h3', null, '★ Favoris'); menu.appendChild(h1);
    if (!favs.length) menu.appendChild(el('p', null, 'Aucun favori pour l\u2019instant.'));
    favs.forEach(function (u) {
      var a = el('a', null, u.replace(/^https:\/\//, '')); a.href = '#';
      a.addEventListener('click', function (ev) { ev.preventDefault(); menu.className = ''; navigate(u); });
      menu.appendChild(a);
    });
    var h2 = el('h3', null, 'Historique (cet appareil)'); menu.appendChild(h2);
    if (!hist.length) menu.appendChild(el('p', null, 'Historique vide.'));
    hist.slice(0, 30).forEach(function (u) {
      var a = el('a', null, u.replace(/^https:\/\//, '')); a.href = '#';
      a.addEventListener('click', function (ev) { ev.preventDefault(); menu.className = ''; navigate(u); });
      menu.appendChild(a);
    });
    var h3 = el('h3', null, '🗂 Collection'); menu.appendChild(h3);
    if (!collections.length) menu.appendChild(el('p', null, 'Collection vide.'));
    collections.forEach(function(u){ var a=el('a',null,u.replace(/^https:\/\//,'')); a.href='#';
      a.addEventListener('click',function(ev){ev.preventDefault();menu.className='';navigate(u);}); menu.appendChild(a); });
    menu.appendChild(el('p', null, 'Téléchargements : gérés par le navigateur hôte (Chrome/Edge) — Zeta ne simule aucun téléchargement. Onglets inactifs : un seul cadre actif en mémoire (onglets dormants).'));
    var clr = el('button', null, 'Effacer l\u2019historique'); clr.type = 'button';
    clr.addEventListener('click', function () {
      hist = []; save('zeta-browser-history', hist); renderMenu(); say('Historique effacé.');
    });
    var zin = el('button', null, 'Zoom +'); zin.type = 'button';
    zin.addEventListener('click', function () { zoom = Math.min(2, zoom + 0.1); frame.style.zoom = zoom; });
    var zout = el('button', null, 'Zoom −'); zout.type = 'button';
    zout.addEventListener('click', function () { zoom = Math.max(0.5, zoom - 0.1); frame.style.zoom = zoom; });
    menu.appendChild(clr); menu.appendChild(zin); menu.appendChild(zout);
  }
  bMenu.addEventListener('click', function () {
    var open = menu.className === 'zb-show';
    if (open) { menu.className = ''; } else { renderMenu(); menu.className = 'zb-show'; }
  });

  document.addEventListener('keydown', function (ev) {
    if (panel.className !== 'zb-open') return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 't') { ev.preventDefault(); newTab(HOME); }
    if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 't') { ev.preventDefault(); bRestore.click(); }
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'w') { ev.preventDefault(); closeTab(active); }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'l') { ev.preventDefault(); omni.focus(); omni.select(); }
    if (ev.key === 'Escape') { panel.className = ''; }
  });

  /* API publique minimale, pour tests et intégration OMEGA/Zeta */
  window.ZetaBrowser = {
    open: function (url) { panel.className = 'zb-open'; if (!tabs.length) newTab(HOME); if (url) navigate(url); else show(); },
    navigate: navigate,
    normalizeInput: normalizeInput,
    state: function () {
      return { tabs: tabs.length, active: active, private: priv,
               url: cur() ? cur().stack[cur().pos] : null,
               favorites: favs.length, history: hist.length, workspace: workspace, closed: closed.length, collections: collections.length };
    }
  };
})();
