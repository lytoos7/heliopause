// HELIOPAUSE — deterministic randomness and procedural naming.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});

  // mulberry32: small, fast, seedable; the whole expedition is reproducible.
  class SeededRandom {
    constructor(seed) {
      this.state = (seed >>> 0) || 1;
    }
    next() {
      this.state = (this.state + 0x6D2B79F5) >>> 0;
      let t = this.state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(min, max) {
      return min + this.next() * (max - min);
    }
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    }
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    }
    chance(p) {
      return this.next() < p;
    }
  }

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

  function generatePlanetName(rng, sectorIndex) {
    return `${rng.pick(H.PLANET_NAME_HEADS)}-${ROMAN[rng.int(0, ROMAN.length - 1)]}`;
  }

  function generateRelicName(rng) {
    return `${rng.pick(H.RELIC_PREFIXES)} ${rng.pick(H.RELIC_SUFFIXES)}`;
  }

  H.SeededRandom = SeededRandom;
  H.generatePlanetName = generatePlanetName;
  H.generateRelicName = generateRelicName;
})();
