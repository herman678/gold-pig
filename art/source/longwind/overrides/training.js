// 练功房 — a small enclosed training courtyard built from the town module: houses close the four sides,
// an open paved yard in the middle, the stage becomes the 武馆正堂, lanterns around the eaves.
// Visual base: Long Wind (MIT). Use with ?level=training&state=explore&fixed=1.
export default {
  id: 'training', no: '练功房', title: '练功房', en: 'Training Ground',
  tagline: '校场 · 木人', enTagline: 'where the blade is sharpened',
  env: { mood: 'golden', u: 0.70, drift: true, storm: 0, rain: 0, wet: 0, wind: 0.35, exposure: 1.15, victoryMood: null },
  layout: {
    arenaRadius: 34, playableRadius: 34,
    playerSpawn: { x: 0, z: 2.2, yaw: Math.PI },
    knoll: { x: 0, z: 0, r: 24, padR: 12 },
    duelCircle: { x: 0, z: 0, r: 12 },
    oldTree: { x: 900, z: 900, r: 0.5, crown: 2 },
    stele: { x: 900, z: -900, r: 0.5, yaw: 0 },
    pavilion: { x: 900, z: 900, r: 4, yaw: 0 },
    graves: [], cairn: { x: 900, z: 900, r: 0.5 }, higanbana: [],
    rockOutcrops: [], standingStones: [],
    road: [[-40, 0], [0, 0], [40, 0]], roadWidth: 4, roadMarkers: [],
    enemySpawns: [],
    views: {
      hero: { pos: [0, 1.7, 8], target: [0, 1.5, -4] },
      aerial: { pos: [26, 30, 38], target: [0, 0, 0] }
    },
    town: {
      street: { x0: -28, x1: 28, width: 8 },
      plaza: { x: 0, z: 0, w: 24, d: 30 },
      frontage: 4.8, depth: 6,
      alleys: [],
      canal: { x: 400, width: 2, depth: 0.2 },
      bridge: { x: 400, span: 2, rise: 0 },
      stage: { x: 0, z: -14.2, yaw: 0 },
      paifang: [{ x: -16, z: 0, yaw: Math.PI / 2 }, { x: 16, z: 0, yaw: Math.PI / 2 }],
      noStageStrings: true
    }
  },
  terrain: { swell: 0.2, undul: 0.12, hummock: 0.02, knollH: 0, knollR: 24, sunRidge: 0, rim: 36, siteFlatten: 1 },
  biome: {
    grassDensity: 0.03, drySpread: 0.2, dirt: 0.85,
    heroTree: false, pines: 0, band: 300, flowers: false, plumes: false,
    props: { stele: false, graves: false, cairn: false, markers: false, pavilion: false },
    town: true, citizens: 0
  },
  spawn: { ring: true, r: 14 },
  waves: [{ title: '饷银', sub: 'Training Pack', enemies: ['bandit', 'bandit', 'bandit', 'bandit', 'bandit', 'bandit', 'bandit', 'bandit', 'bandit', 'swordmaster'], wind: 1, maxAttackers: 2 }],
  next: null
};
