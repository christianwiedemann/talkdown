// 3D-Bühne: lädt die Figuren mit ihren Bewegungen (Quaternius, CC0) und stellt je Kämpfer einen Darsteller bereit.
// Weltkoordinaten sind die logischen Pixel der Bühne: x nach rechts, y nach oben, Boden bei y = 0.
window.Stage3D = (function () {
  var cache = null, SCALE = 60;

  function load() {
    if (cache) return cache;
    var L = new THREE.GLTFLoader();
    // Die Modelle liegen als Base64 in JSON-Dateien und werden hier wieder zu Binärdaten.
    var one = function (u) {
      return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }).then(function (j) {
        var bin = atob(j.glb), buf = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        return new Promise(function (res, rej) { L.parse(buf.buffer, '', res, rej); });
      });
    };
    cache = Promise.all([one('models/u1.json'), one('models/u2.json')]).then(function (g) { return { u1: g[0], u2: g[1] }; });
    return cache;
  }

  function create(canvas, assets, W, H, GY) {
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false });
    renderer.setSize(canvas.width, canvas.height, false);
    renderer.setClearColor(0x000000, 0);
    var scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x4a3f8a, 1.1));
    var sun = new THREE.DirectionalLight(0xffffff, 0.95); sun.position.set(0.3, 1, 1.4); scene.add(sun);
    var cam = new THREE.OrthographicCamera(0, W, GY, GY - H, 1, 3000); cam.position.set(0, 0, 1000);
    var loader = new THREE.TextureLoader(), tmp = new THREE.Vector3(), actors = [], AXIS_X = new THREE.Vector3(1, 0, 0);

    function actor(look, color, headUrl) {
      var group = new THREE.Group(); scene.add(group);
      var rigs = {}, clipRig = {}, cur = null, mats = [], headBones = {}, bones = {}, legPose = null, saved = [];
      // Körperfarbe: Anzugfarbe, deutlich in die Kennfarbe des Kämpfers gezogen, damit man die Figuren auseinanderhält
      var accent = new THREE.Color(color), suit = new THREE.Color(look.suit).lerp(accent, 0.45).lerp(new THREE.Color(0xffffff), 0.18);
      ['u1', 'u2'].forEach(function (key) {
        var root = THREE.SkeletonUtils.clone(assets[key].scene); root.scale.setScalar(SCALE); root.visible = false;
        root.traverse(function (o) {
          if (o.isMesh) {
            o.frustumCulled = false;
            var m = o.material.clone(); m.color.copy(/joint/i.test(o.material.name) ? accent : suit);
            m.roughness = 0.9; m.metalness = 0; m.emissive = new THREE.Color(0x000000); o.material = m; mats.push(m);
          }
          if (o.isBone && /head$/i.test(o.name)) headBones[key] = o;
          if (o.isBone && key === 'u2') bones[o.name] = o;
        });
        var mixer = new THREE.AnimationMixer(root), actions = {};
        assets[key].animations.forEach(function (c) { actions[c.name] = mixer.clipAction(c); clipRig[c.name] = key; });
        rigs[key] = { root: root, mixer: mixer, actions: actions, key: key };
        group.add(root);
      });
      var sprite = null;
      if (headUrl) {
        var sm = new THREE.SpriteMaterial({ map: loader.load(headUrl), transparent: true, depthTest: false });
        sprite = new THREE.Sprite(sm); sprite.scale.set(42, 50, 1); sprite.renderOrder = 10; scene.add(sprite);
      }
      var a = {
        has: function (name) { return !!clipRig[name]; },
        duration: function (name) { var k = clipRig[name]; return k ? rigs[k].actions[name].getClip().duration : 0; },
        // o: { fade (s), speed, at (s), loop }
        play: function (name, o) {
          o = o || {}; var key = clipRig[name]; if (!key) return;
          var rig = rigs[key], act = rig.actions[name];
          if (cur && cur.rig !== rig) { cur.rig.mixer.stopAllAction(); cur.rig.root.visible = false; cur = null; }
          rig.root.visible = true;
          var prev = cur && cur.act !== act ? cur.act : null;
          act.reset(); act.setLoop(o.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); act.clampWhenFinished = true;
          act.time = o.at || 0; act.setEffectiveTimeScale(o.speed === undefined ? 1 : o.speed); act.setEffectiveWeight(1);
          if (prev && o.fade) act.crossFadeFrom(prev, o.fade, false); else if (prev) prev.stop();
          act.play(); cur = { rig: rig, act: act };
        },
        update: function (dt) { if (cur) cur.rig.mixer.update(dt); },
        speed: function (v) { if (cur) cur.act.setEffectiveTimeScale(v); },
        // Tritt: Bein über die Knochen anheben (nur auf dem zweiten Skelett). Winkel in Radiant, 0 = aus.
        leg: function (side, thigh, calf, spine) { legPose = thigh || calf || spine ? { side: side, thigh: thigh, calf: calf, spine: spine } : null; },
        _pre: function () {
          saved.length = 0;
          if (!legPose || !cur || cur.rig.key !== 'u2') return;
          [['thigh_' + legPose.side, legPose.thigh], ['calf_' + legPose.side, legPose.calf], ['spine_01', legPose.spine]].forEach(function (p) {
            var b = bones[p[0]]; if (!b || !p[1]) return;
            saved.push([b, b.quaternion.clone()]); b.rotateOnAxis(AXIS_X, p[1]);
          });
        },
        _post: function () { saved.forEach(function (sv) { sv[0].quaternion.copy(sv[1]); }); },
        place: function (x, up, yaw, z) { group.position.set(x, up, z); group.rotation.y = yaw; },
        show: function (on) { group.visible = on; if (sprite) sprite.visible = on; },
        flash: function (on) { mats.forEach(function (m) { m.emissive.setHex(on ? 0xffffff : 0x000000); }); },
        headXY: function () {
          var b = cur && headBones[cur.rig.key]; if (!b) return [group.position.x, 100];
          group.updateMatrixWorld(true); b.getWorldPosition(tmp); return [tmp.x, tmp.y];
        },
        // Fotokopf: sitzt auf dem Kopfknochen, absichtlich schief und zu groß
        head: function (rot, stretch, dir) {
          if (!sprite) return;
          var p = a.headXY(); sprite.position.set(p[0] + 2 * dir, p[1] + 9, 200);
          sprite.material.rotation = rot; sprite.scale.set(42, 50 * stretch, 1);
        },
        dispose: function () { scene.remove(group); if (sprite) scene.remove(sprite); }
      };
      actors.push(a);
      return a;
    }

    return {
      actor: actor,
      render: function () {
        actors.forEach(function (a) { a._pre(); }); renderer.render(scene, cam); actors.forEach(function (a) { a._post(); });
      },
      dispose: function () { actors.forEach(function (a) { a.dispose(); }); renderer.dispose(); }
    };
  }

  return { load: load, create: create };
})();
