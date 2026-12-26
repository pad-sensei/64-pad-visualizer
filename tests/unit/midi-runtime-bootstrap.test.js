import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const midiPath = path.resolve(here, '../../midi.js');
const source = fs.readFileSync(midiPath, 'utf8');
const indexPath = path.resolve(here, '../../index.html');
const index = fs.readFileSync(indexPath, 'utf8');

// Run the helper as the HTML parser would and return the scripts it asks for, in order.
function parserTimeAssets(helperSrc) {
  const written = [];
  const document = {
    readyState: 'loading',
    currentScript: { src: 'https://example.test/app/' + helperSrc },
    write: html => written.push(html.match(/src="([^"]+)"/)[1]),
  };
  const helper = fs.readFileSync(path.resolve(here, '../../midi-input-state.js'), 'utf8');
  vm.runInNewContext(helper, { window: {}, document });
  return written;
}

describe('browser MIDI ownership bootstrap', () => {
  it('loads the ownership helper before the MIDI runtime in the app shell', () => {
    const helper = index.search(/midi-input-state\.js\?v=[\d.]+/);
    const midi = index.search(/midi\.js\?v=[\d.]+/);

    expect(helper).toBeGreaterThanOrEqual(0);
    expect(midi).toBeGreaterThanOrEqual(0);
    expect(helper).toBeLessThan(midi);
  });

  it('precaches observed payload dependencies before the MIDI bootstrap', () => {
    const swPath = path.resolve(here, '../../sw.js');
    const sw = fs.readFileSync(swPath, 'utf8');
    const observedCore = sw.search(/'pad-core\/observed-structure\.js\?v=[\d.]+'/);
    const consumer = sw.search(/'observed-ust-consumer\.js\?v=[\d.]+'/);
    const helper = sw.search(/midi-input-state\.js\?v=[\d.]+/);
    const midi = sw.search(/midi\.js\?v=[\d.]+/);

    expect(observedCore).toBeGreaterThanOrEqual(0);
    expect(consumer).toBeGreaterThan(observedCore);
    expect(helper).toBeGreaterThan(consumer);
    expect(midi).toBeGreaterThan(helper);
  });

  it('precaches parser-time audio assets at the dynamically injected audio cache version', () => {
    const audioVersion = index.match(/window\.APP_VERSION\s*=\s*'([\d.]+)'/)?.[1];
    const dynamicMasterTail = index.indexOf("'master-tail.js'");
    const dynamicAudioBinding = index.indexOf("'audio-ui-binding.js'");
    const swPath = path.resolve(here, '../../sw.js');
    const sw = fs.readFileSync(swPath, 'utf8');
    const precachedMasterTail = sw.indexOf(`'master-tail.js?v=${audioVersion}'`);
    const precachedAudioBinding = sw.indexOf(`'audio-ui-binding.js?v=${audioVersion}'`);

    expect(audioVersion).toBeTruthy();
    expect(dynamicMasterTail).toBeGreaterThanOrEqual(0);
    expect(dynamicAudioBinding).toBeGreaterThan(dynamicMasterTail);
    expect(precachedMasterTail).toBeGreaterThanOrEqual(0);
    expect(precachedAudioBinding).toBeGreaterThan(precachedMasterTail);
  });

  it('loads parser-time observed dependencies at exactly the versions the service worker precaches', () => {
    const helperSrc = index.match(/<script src="(midi-input-state\.js\?v=[\d.]+)"/)?.[1];
    const sw = fs.readFileSync(path.resolve(here, '../../sw.js'), 'utf8');
    expect(helperSrc).toBeTruthy();

    const assets = parserTimeAssets(helperSrc);
    expect(assets.map(asset => asset.split('?')[0])).toEqual([
      'pad-core/observed-structure.js',
      'observed-ust-consumer.js',
    ]);
    for (const asset of assets) {
      expect(asset).toMatch(/\?v=[\d.]+$/);
      expect(sw).toContain(`'${asset}'`);
    }
  });

  it('keeps the observed dependencies on the helper version after a version bump', () => {
    expect(parserTimeAssets('midi-input-state.js?v=99.0.1')).toEqual([
      'pad-core/observed-structure.js?v=99.0.1',
      'observed-ust-consumer.js?v=99.0.1',
    ]);
  });

  it('inherits the app-shell cache version for the parser-time ownership fallback', () => {
    const helperVersion = index.match(/midi-input-state\.js\?v=([\d.]+)/)?.[1];
    const swPath = path.resolve(here, '../../sw.js');
    const sw = fs.readFileSync(swPath, 'utf8');

    expect(helperVersion).toBeTruthy();
    expect(sw).toContain(`'midi-input-state.js?v=${helperVersion}'`);
    expect(source).toContain('document.currentScript');
    expect(source).not.toMatch(/midi-input-state\.js\?v=\d/);
  });

  it('loads the source-ownership helper before constructing held state', () => {
    const bootstrap = source.indexOf('midi-input-state.js');
    const heldState = source.indexOf('const midiHeldState');
    const bindingState = source.indexOf('const midiPortBindings');

    expect(bootstrap).toBeGreaterThanOrEqual(0);
    expect(heldState).toBeGreaterThan(bootstrap);
    expect(bindingState).toBeGreaterThan(bootstrap);
  });

  it('keeps theory decisions outside the source-ownership helper', () => {
    const helperPath = path.resolve(here, '../../midi-input-state.js');
    const helper = fs.readFileSync(helperPath, 'utf8');

    expect(helper).not.toMatch(/padDetectChord|DETECTED_UST|PAD_QUALITY|TENSION_ROWS|SCALE_AVAIL/);
  });
});
