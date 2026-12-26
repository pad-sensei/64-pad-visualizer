import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function piano() {
  const element = tag => ({
    tag, children: [], style: {}, dataset: {}, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute() {},
    addEventListener() {}, appendChild(child) { this.children.push(child); },
    set innerHTML(value) { if (!value) this.children = []; },
  });
  const svg = element('svg');
  const c = vm.createContext({
    document: {
      write() {}, readyState: 'loading', addEventListener() {}, querySelectorAll: () => [],
      getElementById: id => id === 'piano-display' ? svg : element('div'),
      createElementNS: (_, tag) => element(tag),
    },
    location: { pathname: '/', search: '' }, matchMedia: () => ({ matches: false }),
    localStorage: { getItem: () => null }, t: s => s, _selectedPS: null,
  });
  c.window = c;
  const run = code => vm.runInContext(code, c);
  for (const file of ['pad-core/data', 'pad-core/theory', 'pad-core/render', 'pad-core/chord-resolver',
    'data', 'theory', 'plain', 'builder', 'instruments', 'render', 'midi-input-state', 'midi']) {
    run(readFileSync(file + '.js', 'utf8'));
  }
  for (const name of ['renderDiatonicBar', 'renderParentScales', 'renderVoicingBoxes',
    'updateGuitarPositions', 'updateBassPositions', 'renderLegend', 'renderStaff', 'renderPads',
    'renderCircle', '_syncOverlayHighlight', 'updateLaunchpadLEDs', 'renderGuitarDiagram', 'renderBassDiagram', 'highlightMidiPads',
    'updatePlainDisplay', 'noteOn', 'noteOff', 'ensureAudioResumed', 'handlePerformMidi',
    'refreshLaunchpadLEDs', 'padWebPatchPushMidiDiag', 'updateOctaveLabel', 'saveAppSettings']) c[name] = () => {};
  run(`AppState.mode = 'input'; PlainState.subMode = 'capture';

    scheduleMidiUpdate = updateMidiDisplay; applyVelocityCurve = v => v;`);
  function lit(code) {
    run(code);
    // pad-core draws white then black keys, followed by hit areas in the same order.
    const keys = svg.children.filter(e => e.tag === 'rect');
    const hits = keys.filter(e => e.dataset.midi != null);
    return hits.filter((_, i) => !['#eee', '#222'].includes(keys[i].attrs.fill))
      .map(e => Number(e.dataset.midi)).sort((a, b) => a - b);
  }
  return { lit, markers: () => svg.children.filter(e => e.tag === 'path').length };
}

it('lights only the selected pad pitches', () => {
  const { lit } = piano();
  expect(lit('[36,64,67].forEach(togglePlainNote)')).toEqual([36,64,67]);
  expect(lit('[36,64,67].forEach(togglePlainNote)')).toEqual([]);
});

it('keeps the captured chord lit at its own pitches after the keys are released', () => {
  const { lit } = piano();
  expect(lit('[36,64,67].forEach(n => onMidiNoteOn(n,100))')).toEqual([36,64,67]);
  expect(lit('[36,64,67].forEach(n => onMidiNoteOff(n))')).toEqual([36,64,67]);
});

it('restores the scale after MIDI input including a single remaining note', () => {
  const { lit } = piano();
  const scale = lit("AppState.mode = 'scale'; AppState.key = 0; AppState.scaleIdx = 0; render()");
  expect(scale.filter(n => n % 12 === 0)).toEqual([36,48,60,72]);
  expect(lit('[36,64,67].forEach(n => onMidiNoteOn(n,100))')).toEqual([36,64,67]);
  expect(lit('[64,67].forEach(n => onMidiNoteOff(n))')).toEqual([36]);
  expect(lit('onMidiNoteOff(36)')).toEqual(scale);
});

it('keeps Stock hand positions', () => {
  const { lit } = piano();
  expect(lit(`AppState.mode = 'chord';
    Object.assign(StockState, { enabled: true, currentIndex: 0, lhMidi: [36], rhMidi: [64,67], degreeMap: {} });
    renderPianoDisplay(0, new Set([0,4,7]))`)).toEqual([36,64,67]);
});

it('marks both edges without following automatic pad octave shifts', () => {
  const { lit, markers } = piano();
  lit("AppState.mode = 'scale'; render()");
  expect(lit('[36,35,84].forEach(n => onMidiNoteOn(n,100))')).toEqual([36]);
  expect(markers()).toBe(2);
  expect(lit('[35,84].forEach(n => onMidiNoteOff(n))')).toEqual([36]);
  expect(markers()).toBe(0);
});

it('adds MIDI to pad selections and shows recalled notes at the same pitch', () => {
  const { lit } = piano();
  expect(lit('togglePlainNote(36); onMidiNoteOn(64,100); onMidiNoteOff(64)')).toEqual([36,64]);
  expect(lit('PlainState.activeNotes = new Set([64]); render()')).toEqual([64]);
});

it('keeps a named chord across octaves and a selected voicing at its own pitches', () => {
  const { lit } = piano();
  expect(lit("AppState.mode = 'chord'; renderPianoDisplay(0, new Set([0,4,7]))")).toHaveLength(12);
  expect(lit(`VoicingState.selectedBoxIdx = 0;
    VoicingState.lastBoxes = [{ midiNotes: [48,64,67] }];
    renderPianoDisplay(0, new Set([0,4,7]))`)).toEqual([48,64,67]);
});
