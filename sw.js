var CACHE_NAME = '64pad-v1100-keyboard-pitch-20261226-1';
var ASSETS = [
  './',
  'index.html',
  'style.css?v=6.7.56',
  'pad-core/data.js?v=1.9.0-colors1',
  'pad-core/theory.js?v=1.8.1-altered-dominant1',
  'pad-core/chord-resolver.js?v=1.8.1-resolution2',
  'pad-core/render.js?v=6.7.56',
  'pad-core/circle.js?v=6.7.56',
  'pad-core/builder-ui.js?v=6.7.56',
  'pad-core/incremental.js?v=6.7.56',
  'data.js?v=1.10.0-keyboard-pitch1',
  'host-adapter.js?v=6.7.61',
  'audio-core/audio-master.js?v=6.7.61',
  'audio-core/audio-effects.js?v=6.7.61',
  'audio-core/audio-reverb.js?v=6.7.61',
  'audio-core/audio-sampler.js?v=6.7.61',
  'audio-core/audio-engines.js?v=6.7.61',
  'audio-core/audio-persistence.js?v=6.7.61',
  'audio-core/audio-overlay.js?v=6.7.61',
  'audio-core/audio-voice.js?v=6.7.61',
  'audio-core/audio.js?v=6.7.61',
  'master-tail.js?v=6.7.61',
  'audio-ui-binding.js?v=6.7.61',
  'theory.js?v=1.10.0-keyboard-pitch1',
  'chord-resolution-ui.js?v=1.8.1-alias-equation9',
  'tasty-stock.js?v=6.7.56',
  'staff.js?v=6.7.56',
  'instruments.js?v=1.10.0-keyboard-pitch1',
  'circle-ui.js?v=6.7.56',
  'parent-scales-ui.js?v=6.7.56',
  'play-controls.js?v=6.7.56',
  'double-stop.js?v=6.7.56',
  'render.js?v=1.10.0-keyboard-pitch1',
  'builder.js?v=1.8.0-parity2',
  'pad-core/observed-structure.js?v=6.7.56',
  'observed-ust-consumer.js?v=6.7.56',
  'midi-input-state.js?v=6.7.56',
  'push-midi-port-contract.js?v=1.8.0-liveport3',
  'push-midi-cc-map.js?v=1.8.0',
  'push-web-control.js?v=1.8.0-active-color',
  'launchpad-programmer.js?v=1.9.2-firmware1',
  'midi.js?v=1.10.0-keyboard-pitch1',
  'push-display-webusb.js?v=webusb-20260911-10',
  'push-surface-cleanup.js?v=webusb-20260911-7',
  'push-display-webusb-app.js?v=webusb-20260915-headline-layout1',
  'push-display-text-fit.js?v=20260914-readable-wrap',
  'plain.js?v=1.8.1-resolution2',
  'perform.js?v=6.7.56',
  'i18n.js?v=6.7.56',
  'main.js?v=1.9.0-colors1',
  'tutorial-data.js?v=1.9.0-colors1',
  'tutorial.js?v=6.7.56',
  'lang-en.js?v=1.10.0-keyboard-pitch1',
  'lang-ja.js?v=1.10.0-keyboard-pitch1',
  'lang-zh.js?v=1.10.0-keyboard-pitch1',
  'lang-es.js?v=1.10.0-keyboard-pitch1',
  'lang-fr.js?v=1.10.0-keyboard-pitch1',
  'lang-pt.js?v=1.10.0-keyboard-pitch1',
  'lang-de.js?v=1.10.0-keyboard-pitch1',
  'lang-ko.js?v=1.10.0-keyboard-pitch1',
  'lang-it.js?v=1.10.0-keyboard-pitch1',
  'audio-core/epiano-engine.js?v=6.7.61',
  'audio-core/epiano-worklet-engine.js?v=6.7.61',
  'audio-core/epiano-worklet-processor.js?v=6.7.61',
  'audio-core/spring-reverb-processor.js',
  'data/tasty-recipes.json?v=6.7.56',
  'favicon.svg',
  'img/icon-192.png',
  'img/icon-512.png',
  'audio-core/assets/fdtd/attack_tables.bin?v=6.7.61',
  'audio-core/assets/fdtd/manifest.json?v=6.7.61',
  'audio-core/assets/twin-cab-ir.wav',
];

self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return Promise.all(ASSETS.map(function(url) {
        return fetch(url, { cache: 'reload' }).then(function(res) {
          return cache.put(url, res);
        });
      }));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(names) {
      return Promise.all(
        names.filter(function(n) { return n !== CACHE_NAME; })
             .map(function(n) { return caches.delete(n); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(e) {
  // localhost = dev mode: always fetch from network (no stale cache)
  if (self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1') {
    e.respondWith(fetch(e.request));
    return;
  }
  // Production: network first for navigation, cache first for assets
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).catch(function() {
        return caches.match('index.html');
      })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(function(cached) {
      return cached || fetch(e.request);
    })
  );
});
