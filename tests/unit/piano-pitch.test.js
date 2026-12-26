import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function piano(store = {}) {
  const element = tag => ({
    tag, children: [], style: {}, dataset: {}, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute() {},
    classList: { toggle() {} }, getAttribute(k) { return this.attrs[k]; },
    querySelectorAll(selector) {
      return this.children.filter(e => selector === 'rect[cursor="pointer"]'
        ? e.attrs.cursor === 'pointer' : '.' + e.attrs.class === selector);
    },
    querySelector(selector) { return this.querySelectorAll(selector)[0]; },
    addEventListener() {}, appendChild(child) {
      this.children.push(child);
      child.remove = () => { this.children = this.children.filter(e => e !== child); };
    },
    set innerHTML(value) { if (!value) this.children = []; },
  });
  const svg = element('svg');
  const c = vm.createContext({
    document: {
      write() {}, readyState: 'loading', addEventListener() {}, querySelectorAll: selector => svg.querySelectorAll(selector),
      getElementById: id => id === 'piano-display' ? svg : element('div'),
      createElementNS: (_, tag) => element(tag),
    },
    location: { pathname: '/', search: '' }, matchMedia: () => ({ matches: false }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, t: s => s, _selectedPS: null,
  });
  c.window = c;
  const run = code => vm.runInContext(code, c);
  for (const file of ['pad-core/data', 'pad-core/theory', 'pad-core/render', 'pad-core/chord-resolver',
    'data', 'theory', 'plain', 'builder', 'instruments', 'render', 'midi-input-state', 'midi', 'perform']) {
    run(readFileSync(file + '.js', 'utf8'));
  }
  for (const name of ['renderDiatonicBar', 'renderParentScales', 'renderVoicingBoxes',
    'updateGuitarPositions', 'updateBassPositions', 'renderLegend', 'renderStaff', 'renderPads',
    'renderCircle', '_syncOverlayHighlight', 'updateLaunchpadLEDs', 'renderGuitarDiagram', 'renderBassDiagram', 'highlightMidiPads',
    'updatePlainDisplay', 'noteOn', 'noteOff', 'ensureAudioResumed', 'noteOffAll', 'playMidiNotes', 'updateMemorySlotUI', 'playCurrentChord',
    'refreshLaunchpadLEDs', 'padWebPatchPushMidiDiag', 'updateOctaveLabel']) c[name] = () => {};
  const save = c.saveAppSettings;
  c.saveAppSettings = () => {};
  run(`showPiano = true; AppState.mode = 'input'; PlainState.subMode = 'capture';

    scheduleMidiUpdate = updateMidiDisplay; applyVelocityCurve = v => v;`);
  function lit(code) {
    run(code);
    // pad-core draws white then black keys, followed by hit areas in the same order.
    const keys = svg.children.filter(e => e.tag === 'rect');
    const hits = keys.filter(e => e.dataset.midi != null);
    return hits.filter((_, i) => !['#eee', '#222'].includes(keys[i].attrs.fill))
      .map(e => Number(e.dataset.midi)).sort((a, b) => a - b);
  }
  const hits = () => svg.querySelectorAll('rect[cursor="pointer"]');
  const color = n => svg.children.filter(e => e.tag === 'rect')[hits().findIndex(e => +e.dataset.midi === n)].attrs.fill;
  return { save, lit, hits, color, links: () => svg.querySelectorAll('.link-highlight').length, markers: () => svg.children.filter(e => e.tag === 'path').length };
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

const scaleMode = "AppState.colorOff = false; AppState.mode = 'scale'; AppState.key = 0; AppState.scaleIdx = 0; render()";

it('B1 clears keys and overflow when Link starts mid-hold', () => {
  const { lit, markers, links } = piano();
  const scale = lit(scaleMode);
  expect(lit('onMidiNoteOn(61,100); onMidiNoteOn(84,100)')).toEqual([61]);
  lit('toggleLinkMode()');
  const heldLinks = links();
  lit('onMidiNoteOff(61); onMidiNoteOff(84)');
  expect(markers()).toBe(0);
  expect(links()).toBe(0);
  expect(lit('')).toEqual(scale);
  expect(heldLinks).toBe(2);
});

it.each([
  ['Scale', scaleMode],
  ['Stock', `AppState.mode = 'chord';
    Object.assign(StockState, { enabled: true, currentIndex: 0, lhMidi: [36], rhMidi: [60], degreeMap: {} }); render()`],
  ['voicing', `AppState.mode = 'chord'; BuilderState.root = 0; BuilderState.quality = { name: 'Maj', pcs: [0,4,7] };
    VoicingState.selectedBoxIdx = 0; VoicingState.lastBoxes = [{ midiNotes: [36,52,55] }]; render()`],
])('B2 Perform overrides and restores %s', (mode, setup) => {
  const { lit } = piano();
  const before = lit(setup);
  if (mode === 'voicing') expect(before).toEqual([36,52,55]);
  if (mode === 'Stock') expect(before).toEqual([36,60]);
  expect(lit(`memoryViewMode = 'perform'; PlainState.memory[0] = { midiNotes: [48,64,67] }; performPadTap(0)`)).toEqual([48,64,67]);
  expect(lit('clearPerform()')).toEqual(before);
});

it.each([-1,1,2,3])('B3 manual octave %i moves keys and click targets', octave => {
  const { lit, hits } = piano();
  lit(scaleMode);
  const start = 36 + octave * 12;
  expect(lit(`shiftOctave(${octave})`).filter(n => n % 12 === 0)).toEqual([start,start+12,start+24,start+36]);
  const range = () => hits().map(e => +e.dataset.midi).sort((a,b) => a-b);
  const expected = Array.from({length: 48}, (_, i) => start + i);
  expect(range()).toEqual(expected);
  lit(`onMidiNoteOn(${octave < 0 ? 96 : 24},100)`);
  expect(range()).toEqual(expected);
});

it('C2 keeps held pitches through a full redraw', () => {
  const { lit } = piano();
  lit(scaleMode);
  lit('onMidiNoteOn(61,100)');
  expect(lit("toggleInstrument('guitar')")).toEqual([61]);
});

it('C2 redraws Link circles and overflow while held', () => {
  const { lit, links } = piano();
  lit(scaleMode);
  lit('toggleLinkMode(); onMidiNoteOn(61,100); onMidiNoteOn(84,100)');
  expect(links()).toBe(2);
  lit("toggleInstrument('guitar')");
  expect(links()).toBe(2);
});

it('C3 restores the characteristic B color after release', () => {
  const { lit, color } = piano();
  lit(scaleMode);
  const b = color(59);
  expect(b).not.toBe(color(57));
  lit('onMidiNoteOn(61,100); onMidiNoteOff(61)');
  expect(color(59)).toBe(b);
});

it('C1 skips hidden and unchanged keyboards', () => {
  const { lit, hits } = piano();
  lit('showPiano = false; render()');
  expect(hits()).toHaveLength(0);
  lit('showPiano = true; togglePlainNote(60)');
  const key = hits()[0];
  expect(key).toBeDefined();
  lit('render()');
  expect(hits()[0]).toBe(key);
  lit(scaleMode);
  lit('[48,64,67].forEach(n => onMidiNoteOn(n,100))');
  const heldKey = hits()[0];
  lit('render()');
  expect(hits()[0]).toBe(heldKey);
  lit('onMidiNoteOff(67)');
  expect(hits()[0]).not.toBe(heldKey);
});

it('shows every double-stop note after incoming MIDI moved the pads', () => {
  const { lit } = piano();
  lit(scaleMode);
  lit('onMidiNoteOn(100,100); onMidiNoteOff(100)');
  lit(`doubleStopActive = () => true; doubleStopCurrentNotes = () => [83,86]`);
  expect(lit('renderPianoDisplay(lastRenderState)')).toEqual([83,86]);
});

it('keeps the keyboard range across a reload after incoming MIDI moved the pads', () => {
  const range = p => p.hits().map(e => +e.dataset.midi).sort((a,b) => a-b);
  const store = {};
  const first = piano(store);
  first.lit(scaleMode);
  const before = range(first);
  first.lit('onMidiNoteOn(100,100); onMidiNoteOff(100)');
  expect(range(first)).toEqual(before);
  first.save();
  const second = piano(store);
  second.lit('loadAppSettings(); showPiano = true; render()');
  expect(range(second)).toEqual(before);
  second.lit('shiftOctave(-1)');
  expect(range(second)[0]).toBe(60); // moved by hand: the keyboard follows the pads again
  second.save();
  const third = piano(store);
  third.lit('loadAppSettings(); showPiano = true; render()');
  expect(range(third)).toEqual(range(second));
});

it('returns to the mode display when Perform is left with its button', () => {
  const { lit } = piano();
  const scale = lit(scaleMode);
  expect(lit(`toggleMemoryView('perform'); PlainState.memory[0] = { midiNotes: [48,64,67] }; performPadTap(0)`)).toEqual([48,64,67]);
  expect(lit('togglePerformMode()')).toEqual(scale);
});

it('follows the pads again when a host moves them directly, even back to the same octave', () => {
  const { lit, hits } = piano();
  const low = () => Math.min(...hits().map(e => +e.dataset.midi));
  lit(scaleMode);
  lit('onMidiNoteOn(100,100); onMidiNoteOff(100)');
  expect(low()).toBe(36);
  lit('showPiano = false; AppState.octaveShift = 2'); // the Desktop app writes the octave itself
  lit('AppState.octaveShift = 3; showPiano = true; render()');
  expect(low()).toBe(72);
});
