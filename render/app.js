// Spielt genau einen Kampf ab. Alles, was den Kampf beschreibt, kommt aus D (der JSON-Datei).
// Die Figuren sind 3D-Darsteller (stage3d.js); Hintergrund und Effekte liegen als 2D-Ebenen dahinter und davor.
window.bootFight = function (D, assets) {
  var alive = true;
  var F = D.fighters, R = D.rounds, MV = D.moves;
  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  var mmss = function (t) {
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  };
  var url = function (t) {
    return 'https://www.youtube.com/watch?v=' + encodeURIComponent(D.video.id) + (t ? '&t=' + t + 's' : '');
  };
  var ids = Object.keys(F), MULTI = ids.length > 2;
  var PAL = ['#ff5a6a', '#5cabff', '#ffd23f', '#7be0a4'];
  ids.forEach(function (id, i) { if (!F[id].color) F[id].color = PAL[i % PAL.length]; });
  var ink = function (id, text) { return '<span style="color:' + F[id].color + '">' + esc(text) + '</span>'; };

  // ---- Daten vorbereiten: Seiten, Ziele, Aufstellung je Schlag -------------
  var VAR = { logik: ['Gerade', 'Fronttritt', 'Cross'], behauptung: ['Schwinger', 'Hoher Tritt'] };
  var cnt = {};
  R.forEach(function (r) {
    if (!r.left) { r.left = [ids[0]]; r.right = [ids[1]]; }
    var v = r.verdict;
    if (r.left.indexOf(v.winner) >= 0) v.winner = 'L'; else if (r.right.indexOf(v.winner) >= 0) v.winner = 'R';
    var fl = r.left[0], fr = r.right[0];
    r.blows.forEach(function (b) {
      b.side = r.left.indexOf(b.by) >= 0 ? 'L' : 'R';
      if (b.side === 'L') { fl = b.by; b.to = b.to || fr; fr = b.to; } else { fr = b.by; b.to = b.to || fl; fl = b.to; }
      b.fl = fl; b.fr = fr;
      var c = cnt[b.by] || (cnt[b.by] = {}), n = c[b.move] || 0; c[b.move] = n + 1;
      b.v = VAR[b.move] ? n % VAR[b.move].length : 0; b.vn = VAR[b.move] ? VAR[b.move][b.v] : MV[b.move].name;
    });
    r.fl = fl; r.fr = fr;
    r.short = r.blows.filter(function (b) { return b.wichtig !== false; });
  });
  var sideOf = function (r, id) { return r.left.indexOf(id) >= 0 ? 'L' : r.right.indexOf(id) >= 0 ? 'R' : null; };
  var names = function (list) { return list.map(function (id) { return F[id].name; }).join(' + '); };

  // Kurzfassung zeigt nur die wichtigen Schläge, die Langfassung alle.
  var EXT = false, HAS_EXT = R.some(function (r) { return r.short.length < r.blows.length; });
  var shown = function (r) { return EXT ? r.blows : r.short; };
  var steps = [];
  function build() {
    steps = [];
    R.forEach(function (r, i) {
      steps.push({ k: 'intro', r: i });
      shown(r).forEach(function (b, j) { steps.push({ k: 'blow', r: i, j: j }); });
      steps.push({ k: 'verdict', r: i });
    });
    steps.push({ k: 'final' });
  }
  build();

  // ---- Bilanz ------------------------------------------------------------
  var rec = {};
  ids.forEach(function (id) { rec[id] = { w: 0, d: 0, l: 0, pts: 0, n: 0, hits: 0, tries: 0, fouls: 0, alone: 0 }; });
  R.forEach(function (r) {
    var v = r.verdict;
    r.blows.forEach(function (b) { if (b.move !== 'rueckzug' && b.move !== 'einig') { rec[b.by].tries++; if (b.dmg > 0) rec[b.by].hits++; } });
    v.fouls.forEach(function (f) { rec[f.by].fouls++; });
    ['L', 'R'].forEach(function (s, si) {
      var list = s === 'L' ? r.left : r.right;
      list.forEach(function (id) {
        if (list.length === 1) rec[id].alone++;
        if (!v.score) return;
        rec[id].n++; rec[id].pts += v.score[si];
        if (v.winner === s) rec[id].w++; else if (v.winner === 'draw') rec[id].d++; else rec[id].l++;
      });
    });
  });
  var rank = ids.slice().sort(function (a, b) {
    return MULTI ? (rec[b].w - rec[a].w) || (rec[b].pts / (rec[b].n || 1) - rec[a].pts / (rec[a].n || 1)) : rec[b].pts - rec[a].pts;
  });
  var tie = MULTI ? rec[rank[0]].w === rec[rank[1]].w && rec[rank[0]].pts * rec[rank[1]].n === rec[rank[1]].pts * rec[rank[0]].n : rec[rank[0]].pts === rec[rank[1]].pts;
  var champ = tie ? null : rank[0];
  // Einer gegen viele: Steht bei vielen Kämpfern einer in jeder Runde im Ring, zählt am Ende er gegen alle anderen zusammen.
  var HOST = ids.length > 4 ? ids.filter(function (id) { return R.every(function (r) { return sideOf(r, id); }); })[0] || null : null;
  var CROWD = D.crowd || 'Herausforderer', hostLost = HOST ? rec[HOST].l : 0, hostWon = HOST ? rec[HOST].w : 0;
  var callOf = function (r) {
    var v = r.verdict;
    return v.winner === 'none' ? 'Ohne Wertung'
      : v.winner === 'draw' ? 'Unentschieden ' + v.score[0] + ':' + v.score[1]
      : 'Runde an ' + names(v.winner === 'L' ? r.left : r.right) + ' ' + v.score[0] + ':' + v.score[1];
  };
  var winColor = function (r) { var w = r.verdict.winner; return w === 'L' ? F[r.left[0]].color : w === 'R' ? F[r.right[0]].color : null; };

  // ---- Ebenen -------------------------------------------------------------
  var W = 320, H = 200, GY = 172, YAW = 1.25;
  var bgc = $('bg'), fgc = $('cv'), SC = fgc.width / W;
  var bg = bgc.getContext('2d'), fg = fgc.getContext('2d'), cx = fg;
  var stage = window.Stage3D.create($('gl'), assets, W, H, GY);
  var tint = null;
  var P = function (x, y, w, h, c) { cx.fillStyle = tint || c; cx.fillRect(Math.round(x), Math.round(y), w, h); };
  function box(x, y, w, h, c) { P(x - 1, y - 1, w + 2, h + 2, '#0a0818'); P(x, y, w, h, c); }

  // ---- Darsteller und ihre Abläufe ----------------------------------------
  // Ein Ablauf ist eine Liste von Schritten: { c: Clip, d: Dauer ms, sp: Tempo, at: Startzeit s, fade: s, loop,
  //   off: Ziel-Versatz nach vorn, up: Ziel-Höhe, spin: Ziel-Drehung, ev: Ereignis am Ende }
  var STANCE = { c: 'Punch_Enter', at: 0.84, fade: 0.12 };
  var st = {};
  ids.forEach(function (id) {
    st[id] = { x: 0, tx: 0, side: 'L', slot: 0, on: false, actor: stage.actor(F[id].look, F[id].color, F[id].head ? 'heads/' + F[id].head + '.png' : null) };
    st[id].actor.show(false);
  });
  function reset(id) {
    var f = st[id];
    f.q = []; f.seg = null; f.hold = false; f.holdEnd = false; f.off = 0; f.up = 0; f.spin = 0; f.turn = 0; f.kick = 0; f.ext = 0; f.hi = false; f.flash = 0; f.talk = 0; f.ko = false; f.clip = null;
  }
  ids.forEach(reset);
  var dirOf = function (id) { return st[id].side === 'L' ? 1 : -1; };
  var SLOT = { L: [117, 62, 14], R: [203, 258, 306] };
  function clip(k, name, o) { st[k].actor.play(name, o); st[k].clip = name; }
  function stand(k) { if (st[k].clip !== 'stance') { st[k].actor.play(STANCE.c, { at: STANCE.at, speed: 0, fade: STANCE.fade }); st[k].clip = 'stance'; } }
  function run(k, seq, hold) { var f = st[k]; f.q = seq.slice(); f.seg = null; f.hold = false; f.holdEnd = !!hold; }
  var BACK = { c: 'stance', d: 200, off: 0, up: 0 };

  var REACT = {
    flinch: [{ c: 'Hit_Head', d: 240, off: -5, fade: 0.04 }],
    light: [{ c: 'Hit_Head', d: 360, off: -9, fade: 0.04 }, BACK],
    hard: [{ c: 'Hit_Head', d: 520, sp: 0.8, off: -36, fade: 0.04, ev: 'dust' }, { c: 'stance', d: 380, off: 0 }],
    launch: [
      { c: 'Hit_Knockback', d: 420, off: -34, up: 14 }, { d: 410, off: -52, up: 0, ev: 'thud' }, { d: 520 },
      { c: 'LayToIdle', d: 1500, off: -34 }, { c: 'stance', d: 300, off: 0 }
    ],
    block: [{ c: 'Sword_Block', at: 0.12, d: 520, off: -7, fade: 0.05 }, { d: 240 }, BACK]
  };

  // Ein Schlag in zwei Phasen: Während der Satz zu lesen ist, holt die Figur in Zeitlupe aus (wait ms),
  // dann läuft der Rest des Clips schnell bis zum Treffer. pre/hit sind Zeitpunkte im Clip in Sekunden.
  function strike(c, pre, hit, sp, off, ev, wait, onGo) {
    if (wait > 0) return [
      { c: c, d: wait, sp: pre / (wait / 1000), off: off * 0.3, fade: 0.12, ev: onGo },
      { sp: sp, d: (hit - pre) / sp * 1000, off: off, e: 'out', ev: ev }];
    return [{ c: c, d: hit / sp * 1000, sp: sp, off: off, fade: 0.04, e: 'out', ev: ev }];
  }
  // Tritt: Standpose des zweiten Skeletts, das Bein wird über die Knochen geführt. Beim Lesen anwinkeln, dann durchstrecken.
  function kick(hi, off, ev, wait, onGo) {
    var w = Math.max(wait, 1);
    return [
      { c: 'Melee_Hook', at: 0, sp: 0, d: w, kick: 0.7, ext: -1, hi: hi, off: off * 0.3, fade: 0.12, ev: onGo },
      { d: 85, kick: 1, ext: 1, off: off, e: 'out', ev: ev }, { d: 220 },
      { d: 190, kick: 0, ext: 0, off: off * 0.4 }, BACK];
  }
  // Die Art des Arguments ist die Art des Schlags.
  function attack(bl, wait) {
    var I = function () { impact(bl); }, go = function () { camWide(bl); }, rest = wait > 0 ? [] : null;
    switch (bl.move) {
      case 'logik': return bl.v === 1 ? kick(false, 26, I, wait, go) : bl.v
        ? strike('Punch_Cross', 0.16, 0.32, 1.7, 30, I, wait, go).concat([{ sp: 1, d: 340 }, BACK])
        : strike('Punch_Jab', 0.09, 0.2, 1.7, 30, I, wait, go).concat([{ sp: 1, d: 320 }, BACK]);
      case 'behauptung': return bl.v ? kick(true, 30, I, wait, go) : strike('Melee_Hook', 0.1, 0.25, 1.5, 34, I, wait, go).concat(
        [{ sp: 1, d: 180 }, { c: 'Melee_Hook_Rec', d: 460, sp: 1.2, off: 12 }, BACK]);
      case 'beleg': return [ // Roundhouse: beim Lesen aufladen, dann volle Drehung mit gestrecktem Bein auf Kopfhöhe
        { c: 'Spell_Simple_Enter', d: Math.max(420, wait), sp: 0.5 / (Math.max(420, wait) / 1000), fade: 0.1, ev: go },
        { c: 'Melee_Hook', at: 0, sp: 0, d: 110, off: 14, up: 3, kick: 0.6, ext: -1, hi: true, fade: 0.05, ev: function () { swoosh(bl); } },
        { d: 250, off: 34, up: 7, spin: Math.PI * 2, kick: 1, ext: 1, e: 'out', ev: I },
        { d: 230, off: 30, up: 0 },
        { d: 210, kick: 0, ext: 0, off: 14 }, BACK];
      case 'vergleich': return (wait > 0 ? [{ c: 'NinjaJump_Start', at: 0.02, d: wait, sp: 0.12 / (wait / 1000), off: 6, fade: 0.12, ev: go }] : []).concat([
        { c: wait > 0 ? undefined : 'NinjaJump_Start', at: 0.1, sp: 1.5, d: 240, off: 38, up: 8, e: 'out', ev: I }, { sp: 1, d: 180, up: 0 },
        { c: 'NinjaJump_Land', at: 0.25, d: 360, off: 14 }, BACK]);
      case 'autoritaet': return strike('OverhandThrow', 0.26, 0.47, 1.5, 4, function () { throwBook(bl); }, wait, go).concat([{ sp: 1, d: 600 }, BACK]);
      case 'rueckzug': return [ // einräumen: Daumen hoch und einen Schritt zurück
        { d: Math.min(wait, 500) }, { c: 'Yes', d: 350, off: -5, fade: 0.1, ev: I }, { d: 1100, off: -16 }, { c: 'stance', d: 320, off: 0 }];
      case 'einig': return [{ d: Math.min(wait, 500) }, { c: 'Yes', d: 400, fade: 0.1, ev: I }, { d: 1300 }, BACK];
      default: return strike('Punch_Cross', 0.16, 0.32, 1.7, 8, I, wait, go).concat([{ sp: 1, d: 480 }, BACK]); // strohmann
    }
  }
  // Schnelle Vorschläge vor dem Hauptschlag: starke Argumente treffen als Kombination.
  function jabs(bl, n, wait) {
    var out = [], sub = function () { subHit(bl); }, go = function () { camWide(bl); };
    for (var i = 0; i < n; i++) {
      out = out.concat(i % 2 ? strike('Punch_Cross', 0.16, 0.32, 1.9, 30, sub, i ? 0 : wait, go) : strike('Punch_Jab', 0.09, 0.2, 1.9, 30, sub, i ? 0 : wait, go));
      out.push({ d: 90 });
    }
    return out;
  }
  var total = function (fr) { return fr.reduce(function (n, f) { return n + f.d; }, 0); };

  // ---- Zustand -----------------------------------------------------------
  var idx = 0, playing = false, timer = null, typeTimer = null;
  var hp = { L: 100, R: 100 };
  var fx = [], book = null, dummy = null;
  var freezeUntil = 0, slowUntil = 0, shakeUntil = 0, shakeMag = 0, flashUntil = 0, crowdUntil = 0, last = 0;
  var spec = null, combo = { n: 1, done: 0, per: 0 }, hitsText = null, zoom = null;

  // Wer vorn steht, kämpft. Verbündete warten dahinter auf derselben Seite.
  function arrange(r, fl, fr, instant) {
    var put = function (list, front, side) {
      [front].concat(list.filter(function (x) { return x !== front; })).forEach(function (id, i) {
        var f = st[id], x = SLOT[side][Math.min(i, 2)];
        if (!f.on || f.side !== side) { f.x = side === 'L' ? -30 : W + 30; }
        f.side = side; f.tx = x; f.slot = i; f.seen = true;
        if (instant) f.x = x;
      });
    };
    ids.forEach(function (id) { st[id].seen = false; });
    put(r.left, fl, 'L'); put(r.right, fr, 'R');
    ids.forEach(function (id) { st[id].on = st[id].seen; st[id].actor.show(st[id].on); });
  }

  $('meta').innerHTML = 'Nach <a href="' + url(0) + '" target="_blank" rel="noopener">' + esc(D.video.title) + '</a>';
  $('title').innerHTML = HOST ? ink(HOST, F[HOST].name) + ' <small>vs</small> ' + esc((ids.length - 1) + ' ' + CROWD) : ids.map(function (id) { return ink(id, F[id].name); }).join(MULTI ? ' <small>·</small> ' : ' <small>vs</small> ');

  // ---- Zeichnen: Hintergrund und Effekte ---------------------------------
  function txt(str, x, y, color, size, align) {
    cx.font = (size || 8) + 'px "Press Start 2P", monospace'; cx.textAlign = align || 'center';
    cx.fillStyle = '#05040f';
    [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]].forEach(function (o) { cx.fillText(str, x + o[0], y + o[1]); });
    cx.fillStyle = color; cx.fillText(str, x, y);
  }
  function drawStage(now) {
    var i;
    P(0, 0, W, H, '#22305f');
    for (i = 0; i < W; i += 40) P(i, 0, 2, GY, '#2b3b73');
    P(0, 26, W, 2, '#2b3b73');
    P(104, 30, 112, 60, '#0a0820'); P(106, 32, 108, 56, '#1a174a');
    for (i = 0; i < 19; i++) { var a = 3 + Math.abs(Math.sin(now / 240 + i * 0.9)) * 13; P(112 + i * 5.2, 60 - a * 1.4, 3, a * 2.8, i % 2 ? '#5cabff' : '#ff5a6a'); }
    cx.fillStyle = 'rgba(255,230,150,.10)';
    [[52, 128], [268, 192]].forEach(function (s) { cx.beginPath(); cx.moveTo(s[0], 0); cx.lineTo(s[1] - 46, GY); cx.lineTo(s[1] + 46, GY); cx.closePath(); cx.fill(); });
    P(44, 0, 16, 6, '#3a3670'); P(260, 0, 16, 6, '#3a3670');
    P(148, 8, 24, 10, '#2a264f'); P(150, 10, 20, 6, Math.floor(now / 600) % 2 ? '#ff4d5e' : '#7a2430');
    P(0, GY, W, H - GY, '#39406f'); P(0, GY, W, 2, '#6f79b8');
    for (i = -1; i < 9; i++) { cx.fillStyle = '#444c80'; cx.beginPath(); cx.moveTo(160 + (i - 4) * 26, GY + 2); cx.lineTo(160 + (i - 4) * 60, H); cx.lineTo(160 + (i - 4) * 60 + 2, H); cx.lineTo(160 + (i - 4) * 26 + 1, GY + 2); cx.fill(); }
    ids.forEach(function (id) { // Schatten und Farbmarke am Boden
      var f = st[id]; if (!f.on) return;
      var x = f.x + dirOf(id) * f.off, sw = Math.max(14, 34 - f.up);
      cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(Math.round(x - sw / 2), GY + 2, sw, 4);
      P(f.x - 10, GY + 9, 20, 2, F[id].color);
    });
    if (aura && now < aura.until) {
      var af = st[aura.k], ax0 = af.x + dirOf(aura.k) * af.off, on = aura.truth !== 'offen';
      for (i = 0; i < 12; i++) if (on || i % 2) P(ax0 - 24 + i * 4, GY + 5, 3, 2, aura.c);          // Ring am Boden, gestrichelt wenn ungeprüft
      if (on) for (i = 0; i < 7; i++) { var ap = (now / 420 + i * 0.31) % 1; cx.globalAlpha = 1 - ap; P(ax0 - 20 + i * 6.5, GY - 4 - ap * 96, 3, 9, aura.c); cx.globalAlpha = 1; }
    }
  }
  function drawSpecial(now) {
    if (!spec || now > spec.until || now < spec.t0) return;
    var f = st[spec.k], d = dirOf(spec.k), i;
    cx.fillStyle = 'rgba(6,4,24,.62)'; cx.fillRect(-8, -8, W + 16, H + 16);
    for (i = 0; i < 16; i++) {
      var ly = (i * 37 + 11) % (GY - 6), lx = ((i * 71 + now * 0.9 * d) % (W + 80) + W + 80) % (W + 80) - 40;
      P(lx, ly, 26 + (i % 3) * 14, 1, i % 2 ? '#ffffff' : F[spec.k].color);
    }
    for (i = 0; i < 9; i++) {
      var ph = (now / 260 + i * 0.37) % 1, ax = f.x + (i - 4) * 6 * d;
      P(ax, GY - 8 - ph * 120, 3, 10 + (i % 3) * 6, i % 2 ? '#ffffff' : F[spec.k].color);
    }
  }
  function drawCrowd(now) {
    var up = now < crowdUntil;
    for (var p = 0; p < 15; p++) {
      var x = 2 + p * 22 + (p % 2) * 4, y = H - 8 - (p % 3) - (up && (p + Math.floor(now / 90)) % 2 ? 4 : 0);
      P(x, y, 10, 10, '#07061a'); P(x - 4, y + 7, 18, 10, '#07061a');
      if (up && p % 3 === 0) { P(x - 6, y - 6, 3, 9, '#07061a'); P(x + 13, y - 6, 3, 9, '#07061a'); }
    }
  }
  function drawFx(now) {
    fx = fx.filter(function (e) { return now < e.t0 + e.dur; });
    fx.forEach(function (e) {
      var u = (now - e.t0) / e.dur, i;
      if (u < 0) return;
      if (e.type === 'spark' || e.type === 'guard') {
        var c1 = e.c1 || (e.type === 'spark' ? '#fff3a8' : '#bfe0ff'), c2 = e.c2 || (e.type === 'spark' ? '#ffb02e' : '#5cabff'), rr = e.size * (0.3 + u);
        for (i = 0; i < 8; i++) {
          var an = i * Math.PI / 4 + e.rot;
          for (var s = 0.45; s <= 1; s += 0.18) P(e.x + Math.cos(an) * rr * s - 1, e.y + Math.sin(an) * rr * s - 1, i % 2 ? 2 : 3, i % 2 ? 2 : 3, s > 0.8 ? c2 : c1);
        }
        var cs = Math.max(0, Math.round(e.size * 0.6 * (1 - u)));
        P(e.x - cs / 2, e.y - cs / 2, cs, cs, '#ffffff');
      } else if (e.type === 'dust') {
        for (i = 0; i < 4; i++) { var sz = Math.round(5 * (1 - u)) + 1; P(e.x + (i - 1.5) * 5 * (1 + u * 2) * e.dir, GY - 3 - u * (4 + i * 2), sz, sz, '#d6d0f2'); }
      } else if (e.type === 'bit') {
        var t = (now - e.t0) / 1000;
        P(e.x + e.vx * t, Math.min(GY - 2, e.y + e.vy * t + 260 * t * t), 3, 2, e.c);
      } else if (e.type === 'arc') {
        cx.save(); cx.translate(e.x, e.y); cx.scale(e.dir, 1);
        var sweep = Math.min(1, u * 2.2) * Math.PI * 1.05, a0 = -Math.PI * 1.02;
        cx.globalAlpha = 1 - u; cx.lineCap = 'butt';
        cx.strokeStyle = e.c; cx.lineWidth = 11; cx.beginPath(); cx.arc(0, 0, e.r, a0, a0 + sweep); cx.stroke();
        cx.strokeStyle = '#ffffff'; cx.lineWidth = 4; cx.beginPath(); cx.arc(0, 0, e.r + 2, a0 + sweep * 0.25, a0 + sweep); cx.stroke();
        cx.globalAlpha = 1; cx.restore();
      } else if (e.type === 'num') {
        txt(e.v, e.x, e.y - u * 16, e.c, e.size);
      } else if (e.type === 'ok') {
        P(e.x - 1, e.y - 14 - u * 10, 3, 9, '#7be0a4'); P(e.x - 4, e.y - 11 - u * 10, 9, 3, '#7be0a4');
      }
    });
    if (dummy) {
      var rise = Math.min(1, Math.max(0, (now - dummy.t0) / 200)), top = -50 * rise, lean = dummy.hit ? dummy.dir * 4 : 0;
      cx.save(); cx.translate(Math.round(dummy.x), GY); cx.scale(1.7, 1.7);
      tint = now < dummy.flash ? '#ffffff' : null;
      P(-1, top + 22, 3, -top - 22, '#6b4a2a');
      box(-7 + lean, top + 12, 14, 18, '#e2b548'); box(-15 + lean, top + 16, 30, 4, '#e2b548');
      if (!dummy.hit) { box(-5, top, 10, 11, '#f0cf6a'); P(-7, top - 2, 14, 3, '#6b4a2a'); P(-3, top + 4, 2, 2, '#15121f'); P(2, top + 4, 2, 2, '#15121f'); }
      tint = null; cx.restore();
    }
    if (book) {
      var bu = Math.min(1, (now - book.t0) / book.dur);
      var bx = book.x0 + (book.x1 - book.x0) * bu, by = book.y0 + (book.y1 - book.y0) * bu - Math.sin(bu * Math.PI) * book.arc;
      var flip = bu < 1 && Math.floor(now / 55) % 2;
      box(bx - (flip ? 6 : 8), by - (flip ? 8 : 6), flip ? 12 : 16, flip ? 16 : 12, '#a3522c');
      P(bx - (flip ? 4 : 6), by - 1, flip ? 8 : 12, 3, '#f1efe8');
      if (bu >= 1 && !book.done) { book.done = true; book.cb(); if (book.hit) book = null; }
    }
    if (spec && now > spec.t0 && now < spec.t0 + 1000 && Math.floor(now / 70) % 3) {
      var sd = dirOf(spec.k); screenTxt('ROUNDHOUSE!', sd > 0 ? W - 8 : 8, 24, '#ffd23f', 11, sd > 0 ? 'right' : 'left');
    }
    if (hitsText && hitsText.n > 1 && now < hitsText.until) screenTxt(hitsText.n + ' HITS', hitsText.x, 30 - Math.max(0, 1 - (now - hitsText.t0) / 120) * 6, '#ffd23f', 10);
  }

  // ---- Bewegung ----------------------------------------------------------
  var ease = { out: function (u) { return 1 - (1 - u) * (1 - u); }, 'in': function (u) { return u * u; } };
  function update(k, dt, now) {
    var f = st[k], d = dirOf(k);
    if (f.x !== f.tx) { var stp = dt * 0.2, dx = f.tx - f.x; f.x = Math.abs(dx) <= stp ? f.tx : f.x + (dx > 0 ? stp : -stp); }
    var walking = f.x !== f.tx;
    if (!f.seg && f.q.length) {
      var it = f.q.shift();
      f.seg = { it: it, t: 0, off0: f.off, up0: f.up, spin0: f.spin, kick0: f.kick, ext0: f.ext };
      if (it.hi !== undefined) f.hi = it.hi;
      if (it.c === 'stance' || (!it.c && !f.clip)) stand(k);
      else if (it.c) clip(k, it.c, { at: it.at, speed: it.sp, fade: it.fade === undefined ? 0.07 : it.fade, loop: it.loop });
      else if (it.sp !== undefined) f.actor.speed(it.sp);
    }
    if (f.seg) {
      var s = f.seg, i2 = s.it; s.t += dt;
      var u = Math.min(1, s.t / i2.d), v = i2.e ? ease[i2.e](u) : u;
      if (i2.off !== undefined) f.off = s.off0 + (i2.off - s.off0) * v;
      if (i2.up !== undefined) f.up = s.up0 + (i2.up - s.up0) * v;
      if (i2.spin !== undefined) f.spin = s.spin0 + (i2.spin - s.spin0) * v;
      if (i2.kick !== undefined) f.kick = s.kick0 + (i2.kick - s.kick0) * v;
      if (i2.ext !== undefined) f.ext = s.ext0 + (i2.ext - s.ext0) * v;
      if (u >= 1) {
        f.seg = null;
        if (f.spin >= Math.PI * 2 - 0.01) f.spin = 0;
        if (typeof i2.ev === 'function') i2.ev(); else if (i2.ev) dust(k, i2.ev === 'thud');
        if (!f.q.length) f.hold = f.holdEnd;
      }
    } else if (!f.hold) {
      if (walking) { if (f.clip !== 'Walk_Loop') clip(k, 'Walk_Loop', { loop: true, speed: 1.5, fade: 0.1 }); }
      else stand(k);
      f.off += (0 - f.off) * Math.min(1, dt / 90); f.up += (0 - f.up) * Math.min(1, dt / 90); f.kick = 0; f.ext = 0;
    }
    var still = f.clip === 'stance', bob = still ? Math.sin(now / 150 + k.length * 2) : 0, sway = still ? Math.sin(now / 420 + k.length) * 2.5 : 0;
    f.turn += ((camWho === k ? 0.5 : 0) - f.turn) * Math.min(1, dt / 140);
    f.actor.place(f.x + d * (f.off + sway), Math.max(0, f.up) + (bob > 0 ? bob * 1.6 : 0), d * (YAW - f.turn + f.spin), -f.slot * 14);
    // Das kameranahe Bein tritt: rechts beim linken Kämpfer, links beim rechten. Die Winkel unterscheiden sich, weil das linke Bein vorn steht.
    var full = d > 0 ? (f.hi ? -2.5 : -1.95) : (f.hi ? -1.9 : -1.3);
    f.actor.leg(d > 0 ? 'r' : 'l', full * f.kick, f.ext >= 0 ? -0.5 * f.ext * f.kick : 0.9 * -f.ext * f.kick, -0.4 * f.kick);
    f.actor.update(dt / 1000);
    f.actor.flash(now < f.flash);
    var talk = now < f.talk && Math.floor(now / 110) % 2 ? 1.08 : 1;
    f.actor.head((k.length % 2 ? 0.16 : -0.13) + Math.sin(now / 230 + k.length * 3) * 0.07 + (f.ko ? 0.9 * d : 0), talk, d);
  }
  function dust(k, big) {
    var now = performance.now(), f = st[k], d = dirOf(k);
    fx.push({ type: 'dust', x: f.x + d * f.off, y: GY, dir: -d, t0: now, dur: 320 });
    if (big) { shakeUntil = now + 220; shakeMag = 4; fx.push({ type: 'dust', x: f.x + d * (f.off - 24), y: GY, dir: d, t0: now, dur: 360 }); }
  }

  // ---- Kamera: Ausschnitt, der sich auf alle drei Ebenen gemeinsam auswirkt ----
  var world = $('world'); world.style.transformOrigin = '0 0';
  var HOME = { x: W / 2, y: H / 2, s: 1 }, cam = { x: W / 2, y: H / 2, s: 1 }, camT = HOME, camUntil = 0, camWho = null, camRate = 110;
  function camTo(x, y, sc, ms, rate) { camT = { x: x, y: y, s: sc }; camUntil = performance.now() + ms; camRate = rate || 110; }
  // Beim Einblenden des Arguments fährt die Kamera an den Sprecher heran.
  function camIn(bl, read) {
    var f = st[bl.by], d = dirOf(bl.by), quiet = bl.move === 'rueckzug' || bl.move === 'einig';
    var legs = bl.move === 'beleg' || (bl.move === 'logik' && bl.v === 1) || (bl.move === 'behauptung' && bl.v === 1); // bei Tritten müssen die Beine im Bild bleiben
    camWho = bl.by; camTo(f.x + d * 20, GY - (legs ? 58 : 78), quiet || legs ? 1.3 : 1.55, read + (quiet ? 900 : 60), 150);
  }
  // Zum Schlag reißt sie auf beide Kämpfer zurück.
  function camWide(bl) {
    camWho = null; camTo((st[bl.by].x + st[bl.to].x) / 2, GY - 70, 1.18, 700, 45);
    var e = effect(bl);
    if (!e.dmg && !e.self && (bl.move === 'logik' || bl.move === 'behauptung' || bl.move === 'vergleich' || bl.move === 'beleg'))
      run(bl.to, [{ c: 'Sword_Block', at: 0.15, d: 1100, off: -4, fade: 0.05 }, BACK]);
  }
  function camApply(now, dt) {
    if (zoom && now < zoom.until) { cam.x = zoom.x; cam.y = zoom.y; cam.s = Math.max(cam.s, zoom.s); camUntil = 0; }
    var T = now < camUntil ? camT : HOME, k = 1 - Math.exp(-dt / (now < camUntil ? camRate : 160));
    if (now >= camUntil) camWho = null;
    cam.x += (T.x - cam.x) * k; cam.y += (T.y - cam.y) * k; cam.s += (T.s - cam.s) * k;
    var tx = Math.min(0, Math.max(W - W * cam.s, W / 2 - cam.x * cam.s)), ty = Math.min(0, Math.max(H - H * cam.s, H / 2 - cam.y * cam.s));
    if (now < shakeUntil) { tx += (Math.random() - 0.5) * 2 * shakeMag; ty += (Math.random() - 0.5) * 2 * shakeMag; }
    cam.tx = tx; cam.ty = ty;
    world.style.transform = 'translate(' + (tx / W * 100).toFixed(2) + '%,' + (ty / H * 100).toFixed(2) + '%) scale(' + cam.s.toFixed(3) + ')';
  }
  // Schrift bleibt bildschirmfest, auch wenn die Kamera fährt.
  function screenTxt(str, x, y, color, size, align) {
    cx.save(); cx.translate(-cam.tx / cam.s, -cam.ty / cam.s); cx.scale(1 / cam.s, 1 / cam.s); txt(str, x, y, color, size, align); cx.restore();
  }
  function frame(now) {
    if (!alive) return;
    var dt = Math.min(50, now - (last || now)); last = now;
    var scale = now < freezeUntil ? 0 : now < slowUntil ? 0.3 : 1;
    ids.forEach(function (id) { if (st[id].on) update(id, dt * scale, now); });

    camApply(now, dt);

    cx = bg; cx.save(); cx.scale(SC, SC); drawStage(now); drawSpecial(now); cx.restore();
    stage.render();
    cx = fg; cx.clearRect(0, 0, fgc.width, fgc.height); cx.save(); cx.scale(SC, SC);
    drawFx(now); drawCrowd(now);
    if (now < flashUntil) { cx.fillStyle = 'rgba(255,255,255,.55)'; cx.fillRect(0, 0, W, H); }
    cx.restore();
    if (!D.debug) requestAnimationFrame(frame);
  }

  // ---- Faktencheck: abschaltbar. Falsche Tatsache trifft den, der sie benutzt. ----
  var FC = true, HAS_FC = R.some(function (r) { return r.blows.some(function (b) { return b.fact && typeof b.fact.truth === 'number'; }); });
  // Eine Regel für Kampf und Tabelle: Stärke des Arguments mal Wahrheit ergibt die Wucht des Treffers.
  var RULE = { unfair: 40, fair: 80, bonus: 1.3, self: 30, mid: 20, strong: 30 };
  function byTruth(dmg, t) {
    if (t === null) return { dmg: dmg, self: 0, truth: 'offen' };
    if (t < RULE.unfair) return { dmg: 0, self: RULE.self, truth: 'falsch' };
    if (t < RULE.fair) return { dmg: Math.round(dmg * t / 100), self: 0, truth: 'teils' };
    return { dmg: Math.round(dmg * RULE.bonus), self: 0, truth: 'belegt' };
  }
  function effect(bl) { return byTruth(bl.dmg, FC && bl.fact && typeof bl.fact.truth === 'number' ? bl.fact.truth : null); }
  // Wucht in drei Stufen: 1 Kopf zuckt, 2 taumelt zurück, 3 geht zu Boden
  var tier = function (dmg) { return dmg >= RULE.strong ? 3 : dmg >= RULE.mid ? 2 : dmg > 0 ? 1 : 0; };
  var TIER_TEXT = ['kein Treffer', 'zuckt', 'taumelt zurück', 'geht zu Boden'];
  // Prüfstand hat eine Farbe: Sie färbt Aura, Bogen, Funken, Schadenszahl und das Etikett an der Sprechblase.
  var TC = {
    offen: { c: '#e9e9f5', c2: '#a9a9c6', label: 'ungeprüft', mark: '?' },
    belegt: { c: '#4ee08a', c2: '#d6ffe6', label: 'belegt', mark: '✓' },
    teils: { c: '#ffb02e', c2: '#fff3a8', label: 'teils wahr', mark: '≈' },
    falsch: { c: '#ff5a6a', c2: '#ffd0d5', label: 'falsch', mark: '✗' }
  };
  var aura = null;

  // ---- Treffer -----------------------------------------------------------
  function kom(bl) {
    var m = bl.move, n = F[bl.by].name, e = effect(bl), hit = e.dmg > 0, t;
    if (e.self) t = 'Falsche Tatsache! Der Tritt geht nach hinten los.';
    else if (m === 'rueckzug') t = n + ' gibt nach: ' + bl.form + '.';
    else if (m === 'einig') t = 'Kurz sind sich alle einig.';
    else if (m === 'strohmann') t = n + ' verprügelt einen Strohmann.';
    else if (m === 'autoritaet') t = (hit ? 'Wurf sitzt: ' : 'Wurf zu kurz: ') + bl.form + '.';
    else t = bl.vn + (hit ? ' sitzt: ' : ' geblockt: ') + bl.form + (hit && m === 'beleg' ? '!' : '.');
    if (hit && e.truth === 'belegt') t += ' Belegt, trifft härter.';
    if (hit && e.truth === 'teils') t += ' Nur teils wahr, abgeschwächt.';
    if (MULTI && !e.self && m !== 'rueckzug' && m !== 'strohmann' && m !== 'einig') t = n + ': ' + t;
    $('kom-text').textContent = t;
  }
  function headOf(o) { var p = st[o].actor.headXY(); return [p[0], GY - p[1]]; }
  function swoosh(bl) {
    var k = bl.by, d = dirOf(k);
    fx.push({ type: 'arc', x: st[k].x + d * (st[k].off + 14), y: GY - 62, r: 56, dir: d, c: TC[effect(bl).truth].c, t0: performance.now(), dur: 380 });
  }
  function subHit(bl) {
    var now = performance.now(), o = bl.to, od = dirOf(o), h = headOf(o);
    if (!combo.per) { run(o, REACT.block.slice(0, 2)); fx.push({ type: 'guard', x: h[0] + od * 14, y: h[1] + 10, size: 9, rot: 0.2, t0: now, dur: 160 }); return; }
    combo.done++;
    fx.push({ type: 'spark', x: h[0] + od * 8, y: h[1] + 4, size: 12, rot: Math.random(), t0: now, dur: 170 });
    st[o].flash = now + 70; freezeUntil = now + 55; shakeUntil = now + 110; shakeMag = 2;
    run(o, REACT.flinch);
    setHp(st[o].side, hp[st[o].side] - combo.per);
    hitsText = { n: combo.done, x: st[bl.by].side === 'L' ? W - 60 : 60, t0: now, until: now + 1400 };
  }
  function impact(bl) {
    var now = performance.now(), k = bl.by, o = bl.to, m = bl.move, d = dirOf(k), od = dirOf(o), e = effect(bl);
    kom(bl);
    if (e.self) { // falsche Tatsache: Eigentor
      var hs = headOf(k);
      fx.push({ type: 'spark', x: hs[0], y: hs[1], size: 26, rot: Math.random(), t0: now, dur: 300, c1: TC.falsch.c2, c2: TC.falsch.c });
      fx.push({ type: 'num', x: hs[0], y: hs[1] - 16, v: '-' + e.self, size: 13, c: TC.falsch.c, t0: now, dur: 1100 });
      st[k].flash = now + 150; freezeUntil = now + 150; shakeUntil = now + 320; shakeMag = 5; flashUntil = now + 60; crowdUntil = now + 900;
      run(o, REACT.block); st[k].spin = 0; run(k, REACT.launch);
      setHp(st[k].side, hp[st[k].side] - e.self); callout('Falsch!');
      return;
    }
    if (m === 'rueckzug') return;
    if (m === 'einig') {
      ids.forEach(function (id) { if (st[id].on) { var h0 = headOf(id); fx.push({ type: 'ok', x: h0[0], y: h0[1] - 22, t0: now, dur: 700 }); } });
      return;
    }
    if (m === 'strohmann') {
      if (dummy) {
        dummy.hit = true; dummy.flash = now + 120; freezeUntil = now + 90; shakeUntil = now + 160; shakeMag = 2;
        for (var i = 0; i < 18; i++) fx.push({ type: 'bit', x: dummy.x, y: GY - 70, vx: (Math.random() - 0.3) * 160 * d, vy: -60 - Math.random() * 120, c: i % 2 ? '#f0cf6a' : '#e2b548', t0: now, dur: 900 });
        fx.push({ type: 'spark', x: dummy.x, y: GY - 70, size: 16, rot: 0.3, t0: now, dur: 200 });
      }
      return;
    }
    var h = headOf(o), px = h[0] + od * 8, py = h[1] + (m === 'vergleich' || (m === 'logik' && bl.v === 1) ? 30 : 4);
    if (e.dmg > 0) {
      var tr = tier(e.dmg), sup = tr === 3, heavy = tr >= 2 || m === 'beleg';
      var col = TC[e.truth];
      fx.push({ type: 'spark', x: px, y: py, size: sup ? 34 : heavy ? 24 : 16, rot: Math.random(), t0: now, dur: sup ? 380 : heavy ? 300 : 220, c1: col.c2, c2: col.c });
      if (sup) fx.push({ type: 'spark', x: px, y: py, size: 20, rot: 0.4, t0: now + 60, dur: 300, c1: col.c2, c2: col.c });
      st[o].flash = now + (heavy ? 170 : 110);
      freezeUntil = now + (sup ? 240 : heavy ? 160 : 95);
      shakeUntil = now + (sup ? 480 : heavy ? 340 : 220); shakeMag = sup ? 7 : heavy ? 5 : 3;
      if (sup) { slowUntil = now + 800; if (spec) spec.until = now + 500; }
      zoom = { x: px, y: py, s: sup ? 1.5 : heavy ? 1.35 : 1.22, until: now + (sup ? 420 : heavy ? 220 : 140) };
      if (combo.n > 1) { combo.done++; hitsText = { n: combo.done, x: st[k].side === 'L' ? W - 60 : 60, t0: now, until: now + 1500 }; }
      if (heavy) flashUntil = now + 60;
      crowdUntil = now + (heavy ? 900 : 450);
      run(o, REACT[sup ? 'launch' : heavy ? 'hard' : 'light']);
      setHp(st[o].side, hp[st[o].side] - (e.dmg - combo.per * (combo.n - 1)));
      fx.push({ type: 'num', x: px + od * 4, y: py - 16, v: '-' + e.dmg, size: 7 + tr * 2, c: col.c, t0: now, dur: 1100 });
    } else if (m !== 'autoritaet') {
      fx.push({ type: 'guard', x: px + od * 6, y: py + 8, size: 11, rot: 0.2, t0: now, dur: 200 });
      freezeUntil = now + 45; shakeUntil = now + 100; shakeMag = 1;
      if (st[o].clip === 'Sword_Block') run(o, [{ d: 220, off: -11, e: 'out' }, { d: 260 }, BACK]); else run(o, REACT.block);
    }
  }
  function throwBook(bl) {
    var now = performance.now(), k = bl.by, o = bl.to, hit = effect(bl).dmg > 0, d = dirOf(k), h = headOf(o);
    book = {
      t0: now, dur: hit ? 200 : 330, hit: hit, arc: hit ? 8 : 20,
      x0: st[k].x + d * 40, y0: GY - 96,
      x1: hit ? h[0] + dirOf(o) * 8 : (st[k].x + st[o].x) / 2 + d * 6, y1: hit ? h[1] + 4 : GY - 5,
      cb: function () { impact(bl); }
    };
  }

  // ---- Anzeigen ----------------------------------------------------------
  function setHp(side, v) {
    hp[side] = Math.max(0, v);
    $('hp-' + side).style.width = hp[side] + '%'; $('gh-' + side).style.width = hp[side] + '%';
    $('hp-' + side).classList.toggle('low', hp[side] <= 35);
  }
  function hud(r, fl, fr) {
    var line = function (list, front) {
      return [front].concat(list.filter(function (x) { return x !== front; })).map(function (id, i) {
        return '<span style="color:' + F[id].color + (i ? ';opacity:.55' : '') + '">' + esc(F[id].name) + '</span>';
      }).join(' + ');
    };
    $('name-L').innerHTML = r ? line(r.left, fl) : ''; $('name-R').innerHTML = r ? line(r.right, fr) : '';
  }
  // Laufender Stand: Punkte und gewonnene Runden je Kämpfer bis einschließlich Runde upTo - 1
  function tally(upTo) {
    var t = {};
    ids.forEach(function (id) { t[id] = { pts: 0, w: 0 }; });
    R.slice(0, upTo).forEach(function (r) {
      var v = r.verdict; if (!v.score) return;
      r.left.forEach(function (id) { t[id].pts += v.score[0]; if (v.winner === 'L') t[id].w++; });
      r.right.forEach(function (id) { t[id].pts += v.score[1]; if (v.winner === 'R') t[id].w++; });
    });
    return t;
  }
  var scoreTimer = null;
  function score(r, fl, fr, upTo, countFrom) {
    clearInterval(scoreTimer);
    var target = tally(upTo), cur = countFrom === undefined ? target : tally(countFrom);
    var paint = function () {
      var line = function (list, front) {
        return [front].concat(list.filter(function (x) { return x !== front; })).map(function (id) {
          return '<span class="sc" style="--c:' + F[id].color + '">' + (MULTI ? '<i>' + esc(F[id].name) + '</i> ' : '') + '<b>' + cur[id].pts + '</b>' +
            '<u>' + ('★'.repeat(target[id].w && cur[id].pts === target[id].pts ? target[id].w : cur[id].w) || '') + '</u></span>';
        }).join('');
      };
      $('score-L').innerHTML = r ? line(r.left, fl) : ''; $('score-R').innerHTML = r ? line(r.right, fr) : '';
    };
    paint();
    if (countFrom === undefined || !r) return;
    scoreTimer = setInterval(function () {
      var moved = false;
      ids.forEach(function (id) { if (cur[id].pts < target[id].pts) { cur[id].pts++; moved = true; } });
      paint();
      if (!moved) { clearInterval(scoreTimer); $('score-L').classList.add('pop'); $('score-R').classList.add('pop'); }
    }, 70);
  }
  function callout(text) {
    if (D.debug) return;
    var el = $('call'); el.textContent = text; el.className = 'call'; void el.offsetWidth; el.classList.add('go');
  }
  function say(bl, j) {
    var el = $('bubble'), text = bl.short, k = bl.by;
    el.hidden = false; el.className = 'bubble ' + bl.side; el.style.setProperty('--c', F[k].color); el.dataset.j = j;
    $('bubble-name').textContent = MULTI ? F[k].name : '';
    var tag = $('bubble-tag'), ef = effect(bl), has = FC && (bl.fact || bl.move === 'beleg');
    tag.hidden = !has;
    if (has) {
      var tc = TC[ef.truth];
      tag.textContent = tc.mark + ' ' + tc.label + (bl.fact && typeof bl.fact.truth === 'number' ? ' · ' + bl.fact.truth + ' %' : '');
      tag.style.background = tc.c;
    }
    var line = $('bubble-text');
    clearInterval(typeTimer);
    st[k].talk = performance.now() + (reduce ? 0 : text.length * 30 + 300);
    if (reduce || D.debug) { line.textContent = text; return; }
    var n = 0; line.textContent = '';
    typeTimer = setInterval(function () {
      n += 2; line.textContent = text.slice(0, n);
      if (n >= text.length) clearInterval(typeTimer);
    }, 22);
  }
  function banner(kicker, title, sub, color) {
    var el = $('banner');
    if (!kicker) { el.hidden = true; return; }
    el.hidden = false; el.style.setProperty('--c', color || '');
    el.className = 'banner' + (color ? ' tinted' : '');
    el.innerHTML = '<div class="banner-kicker">' + esc(kicker) + '</div>' +
      '<div class="banner-title">' + esc(title) + '</div>' + (sub ? '<div class="banner-sub">' + esc(sub) + '</div>' : '');
  }
  function pips(upTo) {
    var html = '';
    R.forEach(function (r, i) {
      var seen = i < upTo, c = seen ? winColor(r) : null, cur = steps[idx].k !== 'final' && steps[idx].r === i;
      html += '<button type="button" class="pip' + (c ? ' won' : seen ? ' drawn' : '') + (cur ? ' cur' : '') + '"' + (c ? ' style="--c:' + c + '"' : '') +
        ' data-r="' + i + '" aria-label="Runde ' + (i + 1) + '"' + (cur ? ' aria-current="true"' : '') + '>' + (i + 1) + '</button>';
    });
    $('pips').innerHTML = html;
  }
  function item(color, who, line, body, id, open) {
    return '<details class="item"' + (color ? ' style="--c:' + color + '"' : '') + (id ? ' id="' + id + '"' : '') + (open ? ' open' : '') +
      '><summary><span class="who">' + esc(who) + '</span><span class="line">' + esc(line) + '</span></summary><div class="more">' + body + '</div></details>';
  }
  function table(head, rows) {
    return '<div class="card-wrap"><table class="tbl"><thead><tr>' + head + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function finalLog() {
    var th = function (id) { return '<th scope="col" style="color:' + F[id].color + '">' + esc(F[id].name) + '</th>'; };
    var html = '<h2>Warum dieses Ergebnis</h2><p class="explain">' + esc(D.result.text) + '</p>';
    if (MULTI) {
      html += '<h2>Rangliste</h2>' + table('<th scope="col">Kämpfer</th><th scope="col">Siege</th><th scope="col">Remis</th><th scope="col">Verloren</th><th scope="col">Treffer</th><th scope="col">Verwarnt</th>',
        rank.map(function (id) {
          var c = rec[id];
          return '<tr><th scope="row" style="color:' + F[id].color + '">' + esc(F[id].name) + '</th><td>' + c.w + '</td><td>' + c.d + '</td><td>' + c.l +
            '</td><td>' + c.hits + ' von ' + c.tries + '</td><td>' + c.fouls + '</td></tr>';
        }).join(''));
      var ally = '', TEAMS = R.some(function (r) { return r.left.length > 1 || r.right.length > 1; });
      ids.forEach(function (a, i) {
        ids.slice(i + 1).forEach(function (b) {
          var same = 0, opp = 0;
          R.forEach(function (r) { var sa = sideOf(r, a), sb = sideOf(r, b); if (sa && sb) { if (sa === sb) same++; else opp++; } });
          ally += '<tr><th scope="row">' + ink(a, F[a].name) + ' und ' + ink(b, F[b].name) + '</th><td>' + same + '</td><td>' + opp + '</td></tr>';
        });
      });
      if (TEAMS) html += '<h2>Wer stand bei wem</h2>' + table('<th scope="col">Paar</th><th scope="col">Runden gemeinsam</th><th scope="col">Runden gegeneinander</th>', ally) +
        '<p class="explain">' + ids.map(function (id) { return esc(F[id].name) + ' stand ' + rec[id].alone + '-mal allein auf seiner Seite'; }).join(', ') + '.</p>';
    }
    html += '<h2>Punktzettel</h2>' + table('<th scope="col">Runde</th>' + R.map(function (r, i) { return '<th scope="col">' + (i + 1) + '</th>'; }).join('') + '<th scope="col">Σ</th>',
      ids.map(function (id) {
        return '<tr><th scope="row" style="color:' + F[id].color + '">' + esc(F[id].name) + '</th>' + R.map(function (r) {
          var s = sideOf(r, id), sc = r.verdict.score;
          if (!s || !sc) return '<td>–</td>';
          return '<td' + (r.verdict.winner === s ? ' class="win" style="color:' + F[id].color + '"' : '') + '>' + sc[s === 'L' ? 0 : 1] + '</td>';
        }).join('') + '<td class="sum">' + rec[id].pts + '</td></tr>';
      }).join(''));
    var use = {};
    R.forEach(function (r) { r.blows.forEach(function (b) {
      var u = use[b.move] || (use[b.move] = {}), c = u[b.by] || (u[b.by] = [0, 0]); c[0]++; if (b.dmg > 0) c[1]++;
    }); });
    var used = Object.keys(MV).filter(function (m) { return use[m] && m !== 'rueckzug' && m !== 'einig'; });
    var cell = function (m, id) { var c = use[m][id]; return '<td>' + (c ? c[1] + ' von ' + c[0] : '–') + '</td>'; };
    // Bei vielen Kämpfern stehen die Kämpfer in den Zeilen, sonst wird die Tabelle zu breit.
    html += '<h2>Treffer nach Schlagart</h2>' + (ids.length > 4
      ? table('<th scope="col">Kämpfer</th>' + used.map(function (m) { return '<th scope="col">' + esc(MV[m].name) + '</th>'; }).join(''),
        ids.map(function (id) {
          return '<tr><th scope="row" style="color:' + F[id].color + '">' + esc(F[id].name) + '</th>' + used.map(function (m) { return cell(m, id); }).join('') + '</tr>';
        }).join(''))
      : table('<th scope="col">Schlag</th>' + ids.map(th).join(''),
        used.map(function (m) {
          return '<tr><th scope="row">' + esc(MV[m].name) + '</th>' + ids.map(function (id) { return cell(m, id); }).join('') + '</tr>';
        }).join('')));
    return html;
  }
  function log(s) {
    if (s.k === 'final') { $('log').innerHTML = finalLog(); return; }
    var r = R[s.r], list = shown(r), upto = s.k === 'intro' ? -1 : s.k === 'blow' ? s.j : list.length - 1;
    var html = '<h2>Runde ' + (s.r + 1) + ' · ' + esc(r.title) + ' <a href="' + url(r.t) + '" target="_blank" rel="noopener">ab ' +
      mmss(r.t) + ' im Video</a></h2>';
    if (upto < 0) html += '<p class="hint">' + esc(r.question) + (MULTI ? ' ' + esc(names(r.left)) + ' gegen ' + esc(names(r.right)) + '.' : '') + '</p>';
    if (s.k === 'verdict') {
      var fouls = r.verdict.fouls.map(function (f) {
        return '<li>' + ink(f.by, 'Verwarnung ' + F[f.by].name) + ' ' + esc(f.name) + '</li>';
      }).join('');
      var skipped = r.blows.length - list.length;
      html += item(null, 'Ringrichter', callOf(r), '<p>' + esc(r.verdict.text) + '</p>' + (fouls ? '<ul class="fouls">' + fouls + '</ul>' : '') +
        (skipped ? '<p class="fact">Die Kurzfassung lässt in dieser Runde ' + skipped + (skipped === 1 ? ' Nebenargument' : ' Nebenargumente') + ' aus.</p>' : ''), null, true);
    }
    for (var j = 0; j <= upto; j++) {
      var b = list[j], be = effect(b), res = b.move === 'rueckzug' || b.move === 'einig' ? '' : be.self ? ' · Eigentor' : be.dmg ? ' · Treffer' : ' · kein Treffer';
      var fc = '';
      if (FC && b.fact && typeof b.fact.truth === 'number') fc = '<p class="fact">Faktencheck: zu ' + b.fact.truth + ' % gedeckt. ' + esc(b.fact.note || '') +
        (b.fact.sources || []).map(function (q) { return ' <a href="' + esc(q.url) + '" target="_blank" rel="noopener">' + esc(q.title || 'Quelle') + '</a>'; }).join('') + '</p>';
      html += item(F[b.by].color, F[b.by].name, b.short,
        '<span class="form">' + esc(b.vn) + ' · ' + esc(b.form) + res + (b.wichtig === false ? ' · Nebenargument' : '') + (b.unsicher ? ' · Zuordnung unsicher' : '') + '</span><p>' + esc(b.text) + '</p>' + fc, 'log-' + j);
    }
    $('log').innerHTML = html;
  }

  // ---- Schritt anzeigen --------------------------------------------------
  var moveTime = 0, lastRound = -1;
  function show(i, animate) {
    idx = Math.max(0, Math.min(steps.length - 1, i));
    var s = steps[idx], now = performance.now(), live = animate && !reduce;
    clearTimeout(timer); clearInterval(typeTimer);
    ids.forEach(reset);
    fx = []; book = null; dummy = null; freezeUntil = slowUntil = 0; moveTime = 0;
    spec = null; hitsText = null; zoom = null; combo = { n: 1, done: 0, per: 0 }; camUntil = 0; camWho = null; aura = null;
    $('bubble').hidden = true; $('call').className = 'call'; $('kom-text').textContent = '';

    pips(s.k === 'final' ? R.length : s.r + (s.k === 'verdict' ? 1 : 0));
    $('round-no').textContent = s.k === 'final' ? 'Ende' : 'Runde ' + (s.r + 1);

    if (s.k === 'final') {
      setHp('L', 100); setHp('R', 100); hud(null); score(null);
      rank.forEach(function (id, n) {
        var f = st[id], pos = [160, 96, 224, 46, 274][n] || 160;
        if (n > 4) { f.on = false; f.actor.show(false); return; } // auf der Bühne ist Platz für fünf
        f.on = true; f.actor.show(true); f.side = pos <= 160 ? 'L' : 'R'; f.slot = n; f.x = f.tx = pos;
        var dance = HOST ? (hostWon > hostLost ? id === HOST : hostLost > hostWon && id !== HOST && rec[id].w > 0) : champ === id;
        clip(id, dance ? 'Dance_Loop' : 'Idle_Loop', { loop: true }); f.hold = true;
      });
      var head = HOST ? CROWD + ' ' + hostLost + ' : ' + hostWon + ' ' + F[HOST].name : !champ ? 'Unentschieden' : MULTI ? 'Sieger: ' + F[champ].name : 'Punktsieg ' + F[champ].name + ' ' + rec[rank[0]].pts + ':' + rec[rank[1]].pts;
      banner('Schlussgong', head, D.result.short, HOST ? (hostWon > hostLost ? F[HOST].color : null) : champ ? F[champ].color : null);
      $('kom-text').textContent = D.result.short;
      lastRound = -1;
    } else {
      var r = R[s.r], list = shown(r), dealt = { L: 0, R: 0 };
      var before = s.k === 'intro' ? 0 : s.k === 'blow' ? s.j : list.length;
      for (var j = 0; j < before; j++) { var pe = effect(list[j]), ps = list[j].side; dealt[ps === 'L' ? 'R' : 'L'] += pe.dmg; dealt[ps] += pe.self; }
      setHp('L', 100 - dealt.L); setHp('R', 100 - dealt.R);
      var bl = s.k === 'blow' ? list[s.j] : null;
      var fl = bl ? bl.fl : s.k === 'verdict' ? r.fl : r.left[0], fr = bl ? bl.fr : s.k === 'verdict' ? r.fr : r.right[0];
      arrange(r, fl, fr, !live || (lastRound !== s.r && s.k !== 'intro'));
      lastRound = s.r;
      hud(r, fl, fr);
      $('score-L').classList.remove('pop'); $('score-R').classList.remove('pop');
      if (s.k === 'verdict' && live && !D.debug) { score(r, fl, fr, s.r); setTimeout(function () { if (alive && steps[idx] === s) score(r, fl, fr, s.r + 1, s.r); }, 900); }
      else score(r, fl, fr, s.k === 'verdict' ? s.r + 1 : s.r);
      if (s.k === 'intro') {
        banner('Runde ' + (s.r + 1), r.title, r.question);
        $('kom-text').textContent = MULTI ? names(r.left) + ' gegen ' + names(r.right) + '.' : r.question;
      } else if (bl) {
        banner(null);
        var o = bl.to, os = st[o].side, ef = effect(bl);
        say(bl, s.j);
        if (live) {
          if (s.j === 0) callout('Fight!');
          var moving = st[bl.by].x !== st[bl.by].tx || st[o].x !== st[o].tx;
          var comboMove = bl.move === 'logik' || bl.move === 'behauptung' || bl.move === 'vergleich';
          var nj = 0; // ein Argument, ein Schlag
          // Erst lesen, dann schlagen: Der Satz steht, bevor die Bewegung beginnt.
          var lead = s.j === 0 ? 900 : moving ? 450 : 0, read = Math.max(650, 350 + bl.short.length * 48), wait0 = lead + read;
          combo = { n: nj + 1, done: 0, per: ef.dmg > 0 ? Math.floor(ef.dmg / (nj + 1)) : 0 };
          if (bl.move === 'beleg') spec = { k: bl.by, t0: now + lead, until: now + wait0 + 1300 };
          if (FC && (bl.fact || bl.move === 'beleg')) aura = { k: bl.by, truth: ef.truth, c: TC[ef.truth].c, until: now + wait0 + 500 };
          var body = nj ? jabs(bl, nj, read).concat(attack(bl, 0)) : attack(bl, read);
          var seq = (lead ? [{ d: lead, ev: function () { camIn(bl, read); } }] : []).concat(body);
          if (!lead) camIn(bl, read);
          moveTime = total(seq) + 400 + (ef.dmg >= RULE.strong ? 2300 : 0) + (ef.self ? 2300 : 0);
          run(bl.by, seq);
          if (bl.move === 'strohmann') dummy = { x: SLOT[bl.side][0] + dirOf(bl.by) * 46, dir: dirOf(bl.by), t0: now + wait0 - 250, hit: false, flash: 0 };
          else if (bl.move === 'einig') ids.forEach(function (id) { if (st[id].on && id !== bl.by) run(id, [{ d: wait0 }, { c: 'Yes', d: 1700, fade: 0.1 }, BACK]); });
        } else {
          setHp(os, hp[os] - ef.dmg); setHp(bl.side, hp[bl.side] - ef.self); kom(bl);
        }
      } else {
        var v = r.verdict, w = v.winner, won = w === 'L' ? r.left : w === 'R' ? r.right : null;
        var ko = !!won && Math.min(v.score[0], v.score[1]) <= 8;
        if (won) {
          var lost = w === 'L' ? r.right : r.left, lf = w === 'L' ? fr : fl;
          won.forEach(function (id) { clip(id, 'Dance_Loop', { loop: true, fade: 0 }); st[id].hold = true; });
          lost.forEach(function (id) {
            var down = ko && id === lf;
            if (down && live) run(id, [{ c: 'Hit_Knockback', d: 420, off: -30, up: 14 }, { d: 500, off: -46, up: 0, ev: 'thud' }], true);
            else if (down) { clip(id, 'Hit_Knockback', { at: 0.8, speed: 0 }); st[id].off = -46; st[id].hold = true; }
            else { clip(id, 'Idle_Loop', { loop: true, fade: 0 }); st[id].hold = true; }
            st[id].ko = down;
          });
          if (ko && live) { slowUntil = now + 1100; flashUntil = now + 70; shakeUntil = now + 350; shakeMag = 5; crowdUntil = now + 1600; callout('K.O.'); }
        }
        banner(ko ? 'Niederschlag' : 'Ringrichter', callOf(r), v.why, winColor(r));
        $('kom-text').textContent = v.why;
      }
    }
    log(s);
    if (playing) schedule();
    label();
  }

  // Eine Runde läuft nach dem Start von selbst bis zum Urteil.
  function schedule() {
    var s = steps[idx];
    if (s.k === 'final') { playing = false; return; }
    var wait = s.k === 'blow' ? Math.max(moveTime, 1000) + 650 : s.k === 'verdict' ? 4200 + (R[s.r].verdict.why || '').length * 45 : 1900;
    timer = setTimeout(function () { show(idx + 1, true); }, wait);
  }
  function label() {
    var s = steps[idx];
    $('next').textContent = s.k === 'final' ? 'Noch einmal'
      : playing ? 'Pause'
      : s.k === 'verdict' ? (s.r === R.length - 1 ? 'Endstand' : 'Nächste Runde')
      : idx === 0 ? 'Kampf starten'
      : s.k === 'intro' ? 'Runde starten' : 'Weiter';
  }
  function main() {
    var s = steps[idx];
    if (s.k === 'final') { playing = false; show(0, false); return; }
    if (playing) { playing = false; clearTimeout(timer); label(); return; }
    playing = true;
    show(idx + 1, true);
  }
  function introOf(r) { for (var i = 0; i < steps.length; i++) if (steps[i].k === 'intro' && steps[i].r === r) return i; return 0; }

  // ---- Bedienung ---------------------------------------------------------
  $('next').addEventListener('click', main);
  $('stage').addEventListener('click', function (e) { if (!e.target.closest('#bubble')) main(); });
  $('bubble').addEventListener('click', function () {
    playing = false; clearTimeout(timer); label();
    var d = $('log-' + $('bubble').dataset.j);
    if (d) { d.open = true; d.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
  });
  $('pips').addEventListener('click', function (e) {
    var b = e.target.closest('.pip'); if (!b) return;
    playing = true; show(introOf(+b.dataset.r), false);
  });
  document.addEventListener('keydown', function (e) {
    if (!alive) return;
    if (e.key === 'ArrowRight' && idx < steps.length - 1) { playing = false; show(idx + 1, true); }
    if (e.key === 'ArrowLeft') { playing = false; show(idx - 1, false); }
  });
  $('fc').hidden = !HAS_FC;
  $('fc').addEventListener('click', function () {
    FC = !FC; $('fc').textContent = 'Faktencheck ' + (FC ? 'an' : 'aus'); $('fc').setAttribute('aria-pressed', FC ? 'true' : 'false');
    playing = false; show(idx, false);
  });
  $('ext').hidden = !HAS_EXT;
  $('ext').addEventListener('click', function () {
    var s = steps[idx], r = s.k === 'final' ? null : s.r;
    EXT = !EXT; $('ext').textContent = EXT ? 'Langfassung' : 'Kurzfassung'; $('ext').setAttribute('aria-pressed', EXT ? 'true' : 'false');
    build(); playing = false; show(r === null ? steps.length - 1 : introOf(r), false);
  });

  // Treffermatrix: aus denselben Regeln berechnet, nach denen gekämpft wird
  (function () {
    var cols = [['Falsch', 'unter ' + RULE.unfair + ' %', 20, 'falsch'], ['Teils wahr', 'z. B. 60 %', 60, 'teils'], ['Ungeprüft', 'nur Form', null, 'offen'], ['Belegt', 'ab ' + RULE.fair + ' %', 100, 'belegt']];
    var rows = [['Schwach', 10], ['Mittel', 20], ['Stark', 30]];
    $('matrix').innerHTML = '<div class="card-wrap"><table class="tbl mx"><thead><tr><th scope="col">Argument</th>' +
      cols.map(function (c) { return '<th scope="col"><span class="dot" style="background:' + TC[c[3]].c + '"></span>' + c[0] + '<small>' + c[1] + '</small></th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><th scope="row">' + r[0] + '<small>Grundschaden ' + r[1] + '</small></th>' + cols.map(function (c) {
          var e = byTruth(r[1], c[2]);
          return e.self ? '<td class="bad">Eigentor<small>−' + e.self + ' für den Angreifer</small></td>'
            : '<td class="t' + tier(e.dmg) + '">−' + e.dmg + '<small>' + TIER_TEXT[tier(e.dmg)] + '</small></td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' +
      '<p>Die Farbe am Spaltenkopf ist die Farbe des Schlags: Aura beim Ausholen, Funken beim Treffer, Schadenszahl und das Etikett an der Sprechblase.</p>' +
      '<p>' + (HAS_FC ? 'Der Faktencheck lässt sich neben dem Startknopf abschalten, dann gilt für alle die Spalte „Ungeprüft".'
        : 'In diesem Kampf ist noch keine Aussage geprüft. Alle Treffer zählen deshalb nach der Spalte „Ungeprüft".') + '</p>';
  })();
  $('styles').innerHTML = Object.keys(MV).map(function (m) {
    return '<div><dt>' + esc(MV[m].name) + '</dt><dd>' + esc(MV[m].desc) + '</dd></div>';
  }).join('');
  $('credits').innerHTML = (D.credits || []).map(function (c) {
    return esc(c.name) + ': <a href="' + esc(c.page) + '" target="_blank" rel="noopener">' + esc(c.artist || 'Wikimedia Commons') + '</a>, ' + esc(c.license);
  }).join(' · ') || 'Keine Fotos verwendet.';
  var castHtml = ids.map(function (id) { return ink(id, F[id].name) + ' <span>' + esc(F[id].full) + '</span>'; }).join(' · ');
  $('cast').innerHTML = HOST ? '<details><summary>' + ids.length + ' Kämpfer anzeigen</summary>' + castHtml + '</details>' : castHtml;

  if (D.debug) {
    // Entwicklungshilfe: Schritt mit künstlicher Uhr bis zum gewünschten Zeitpunkt durchrechnen, dann steht das Bild.
    var fake = 0; performance.now = function () { return fake; };
    if (D.debug.ext) { EXT = true; build(); }
    setTimeout(function () { show(D.debug.step, true); for (fake = 0; fake <= D.debug.at; fake += 16) frame(fake); }, 900);
  } else { show(0, false); requestAnimationFrame(frame); }

  return function stop() { alive = false; clearTimeout(timer); clearInterval(typeTimer); clearInterval(scoreTimer); stage.dispose(); };
};
