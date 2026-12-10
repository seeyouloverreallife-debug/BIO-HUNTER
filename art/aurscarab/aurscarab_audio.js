(function (root) {
  'use strict';
  const bio = root.BIOHunter ||= {};
  const cues = {
    step: [[68, 28, .14, 'triangle', .11], [405, 279, .039, 'square', .034]],
    quake: [[102, 36, .47, 'sine', .22], [146, 70, .20, 'triangle', .11]],
    introStart: [[54, 42, .73, 'sine', .13]], introEnd: [[110, 55, .56, 'triangle', .17]],
    orbClang: [[1142, 510, .072, 'triangle', .09], [2353, 774, .043, 'sine', .06]],
    orbPrimed: [[452, 886, .18, 'sine', .13]],
    orbReflect: [[171, 129, .50, 'triangle', .23], [567, 416, .40, 'sine', .17], [885, 731, .22, 'sine', .08]],
    lanternDevoured: [[491, 95, .52, 'triangle', .13], [772, 190, .38, 'sine', .075]],
    devourBroken: [[640, 308, .31, 'triangle', .17]],
    wingsOpen: [[89, 207, .55, 'triangle', .14], [151, 244, .27, 'sawtooth', .022]],
    rootShelter: [[199, 436, .52, 'sine', .06]],
    ultimate: [[72, 118, .92, 'sine', .12], [109, 220, .64, 'triangle', .055]],
    partBreak: [[324, 88, .26, 'triangle', .15], [671, 324, .05, 'square', .04]],
    flipped: [[93, 42, .32, 'sine', .15]], lanternsRestored: [[263, 528, .81, 'sine', .12], [395, 790, .67, 'sine', .075]],
    death: [[92, 55, .57, 'sine', .083]],
  };
  const tell = {
    hornSweep: [518, 670, .21, 'sine', .09], hornCharge: [126, 72, .31, 'triangle', .10],
    orbRoll: [116, 182, .28, 'triangle', .06], burrow: [102, 40, .57, 'sine', .11],
    gildSpray: [312, 710, .33, 'triangle', .085], rearSlam: [270, 185, .24, 'triangle', .066],
    devour: [324, 510, .58, 'sine', .075], greatOrb: [107, 186, .49, 'triangle', .10],
    twinCharge: [163, 78, .36, 'triangle', .105], wingDive: [158, 310, .48, 'triangle', .10],
    goldRain: [774, 602, .39, 'sine', .08], quakeRoar: [91, 44, .56, 'sine', .14],
  };

  function create(options = {}) {
    let context;
    let master;
    let humGain;
    let hum;
    let overtone;
    let unlocked = false;
    let paused = false;
    let muted = Boolean(options.muted);
    let darkness = 0;
    let quiet = false;
    let volume = options.volume ?? .68;
    const voices = new Set();
    const lastCue = new Map();
    const audible = () => !!context && unlocked && !paused && !muted && context.state !== 'closed';

    function updateMix() {
      if (!context) return;
      const time = context.currentTime;
      master.gain.setTargetAtTime(audible() ? volume : 0, time, .042);
      humGain.gain.setTargetAtTime(audible() && !quiet ? .017 + darkness * .075 : 0, time, quiet ? .045 : .10);
      hum.frequency.setTargetAtTime(48 - darkness * 12, time, .14);
      overtone.frequency.setTargetAtTime(96 - darkness * 21, time, .14);
    }

    async function unlock() {
      if (context?.state === 'closed') return false;
      const AudioContext = options.AudioContext ?? root.AudioContext ?? root.webkitAudioContext;
      if (!AudioContext && !options.context) return false;
      if (!context) {
        context = options.context ?? new AudioContext();
        master = context.createGain(); master.gain.value = 0; master.connect(context.destination);
        humGain = context.createGain(); humGain.gain.value = 0; humGain.connect(master);
        hum = context.createOscillator(); hum.type = 'sine'; hum.connect(humGain); hum.start();
        const overtoneMix = context.createGain(); overtoneMix.gain.value = .19; overtoneMix.connect(humGain);
        overtone = context.createOscillator(); overtone.type = 'triangle'; overtone.connect(overtoneMix); overtone.start();
      }
      if (context.state === 'suspended' && context.resume) await context.resume();
      unlocked = context.state !== 'suspended';
      updateMix();
      return unlocked;
    }

    function tone([from, to, duration, wave, loudness], power) {
      if (!audible() || voices.size >= 24) return;
      const now = context.currentTime;
      const osc = context.createOscillator();
      const env = context.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(from, now);
      osc.frequency.exponentialRampToValueAtTime(to, now + duration);
      env.gain.setValueAtTime(.001, now);
      env.gain.linearRampToValueAtTime(loudness * power, now + Math.min(.025, duration * .3));
      env.gain.exponentialRampToValueAtTime(.001, now + duration);
      osc.connect(env); env.connect(master);
      const voice = { osc, env };
      voices.add(voice);
      osc.onended = () => { voices.delete(voice); osc.disconnect(); env.disconnect(); };
      osc.start(now); osc.stop(now + duration + .015);
    }

    function hush() {
      for (const { osc, env } of voices) {
        env.gain.cancelScheduledValues(context.currentTime);
        env.gain.setTargetAtTime(.0001, context.currentTime, .02);
        osc.stop(context.currentTime + .06);
      }
      lastCue.clear();
      darkness = 0;
      humGain?.gain.setTargetAtTime(0, context.currentTime, .043);
    }

    function observe(boss, events = []) {
      const state = typeof boss?.snapshot === 'function' ? boss.snapshot() : boss;
      if (!state) return;
      const isQuiet = !!(state.flipped || state.finished || state.rest);
      const next = isQuiet ? 0 : state.darkness || 0;
      if (next !== darkness || quiet !== isQuiet) { darkness = next; quiet = isQuiet; updateMix(); }
      if (!audible()) return;
      for (const event of events) {
        const move = event.move ?? event.id;
        const hint = event.type === 'move' && event.stage === 'tele' && tell[move];
        const list = hint ? [hint] : cues[event.type];
        if (!list) continue;
        const name = hint ? move : event.type;
        const time = event.time ?? state.time ?? context.currentTime;
        if (time - (lastCue.get(name) ?? -Infinity) < .045 && time >= lastCue.get(name)) continue;
        lastCue.set(name, time);
        const power = Math.max(.28, Math.min(1.1, event.power ?? 1));
        for (const sound of list) tone(sound, power);
      }
    }

    return {
      unlock, hush, observe,
      setPaused(value) { paused = !!value; if (paused) hush(); updateMix(); },
      setMuted(value) { muted = !!value; if (muted) hush(); updateMix(); },
      setVolume(value) { volume = Math.max(0, Math.min(1, value)); updateMix(); },
      status: () => ({ unlocked, paused, muted, darkness, voices: voices.size }),
    };
  }

  bio.AurscarabAudio = { create };
})(globalThis);
