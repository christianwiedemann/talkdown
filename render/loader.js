// Lädt die Liste der Kämpfe und startet den gewählten. Die Engine kennt keinen Kampf, sie bekommt nur die JSON-Datei.
(function () {
  var app = document.getElementById('app'), tpl = document.getElementById('tpl'), picker = document.getElementById('picker');
  var index = [], credits = {}, assets = null, stop = null, current = null;
  var json = function (url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url); return r.json(); }); };

  function load(slug) {
    var e = index.filter(function (x) { return x.slug === slug; })[0] || index[0];
    if (!e || e.slug === current) return;
    current = e.slug;
    Array.prototype.forEach.call(picker.children, function (b) { b.setAttribute('aria-current', b.dataset.slug === current ? 'true' : 'false'); });
    json('fights/' + e.slug + '.json').then(function (D) {
      if (current !== e.slug) return;
      if (stop) stop();
      app.innerHTML = ''; app.appendChild(tpl.content.cloneNode(true));
      D.credits = Object.keys(D.fighters).map(function (id) {
        var f = D.fighters[id], m = credits[f.head];
        return m ? { name: f.name, artist: m.artist, license: m.license, page: m.page } : null;
      }).filter(Boolean);
      var dbg = /debug=(\d+),(\d+)(x?)/.exec(location.search);
      if (dbg) D.debug = { step: +dbg[1], at: +dbg[2], ext: !!dbg[3] };
      stop = window.bootFight(D, assets);
    }).catch(function (err) { app.innerHTML = '<p class="hint">Dieser Kampf konnte nicht geladen werden.</p>'; if (window.console) console.error(err); window.__err = String(err && err.stack || err); });
  }

  Promise.all([json('fights/index.json'), json('heads/credits.json').catch(function () { return {}; }), window.Stage3D.load()]).then(function (res) {
    index = res[0]; credits = res[1]; assets = res[2];
    index.forEach(function (e) {
      var b = document.createElement('button');
      b.type = 'button'; b.dataset.slug = e.slug; b.textContent = e.label;
      b.addEventListener('click', function () { load(e.slug); try { location.hash = e.slug; } catch (err) {} });
      picker.appendChild(b);
    });
    load(location.hash.slice(1));
  }).catch(function (err) { app.innerHTML = '<p class="hint">Figuren oder Kampfliste konnten nicht geladen werden.</p>'; window.__err = String(err && err.stack || err); });
  window.addEventListener('hashchange', function () { load(location.hash.slice(1)); });
})();
