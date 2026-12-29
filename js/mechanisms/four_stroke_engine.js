import { HUES, D2R, mod, clamp01, smooth } from '../kit.js';

const R = 0.58;
const L = 1.62;
const CRANK_Y = 0.72;
const TDC_PIN = CRANK_Y + R + L;
const PIN_TO_CROWN = 0.16;
const CHAMBER_FLOOR = 3.22;
const BORE_R = 0.53;
const VALVE_LIFT = 0.18;

// Slider-crank closure: the rod length stays fixed at every crank angle.
function pistonPin(phi) {
  const a = phi * D2R;
  return CRANK_Y + R * Math.cos(a) + Math.sqrt(L * L - (R * Math.sin(a)) ** 2);
}
function pistonTravel(phi) { return TDC_PIN - pistonPin(phi); }
function valveWindow(phi, start, end) {
  const u = mod(phi - start, 720);
  const span = mod(end - start, 720);
  if (u >= span) return 0;
  return VALVE_LIFT * Math.sin(Math.PI * u / span) ** 0.72;
}
const intakeLift = (phi) => valveWindow(phi, 710, 190); // 10° early opening and closing
const exhaustLift = (phi) => valveWindow(phi, 530, 10); // 10° early opening and closing

const phases = [
  { name: 'Intake', nick: 'draw in', list: 'Intake', short: 'IN', key: 'Fresh charge', color: HUES.blue,
    text: 'The crank pulls the piston down and the intake valve opens. The falling piston draws a measured air and petrol mixture into the cylinder; the exhaust valve stays shut.' },
  { name: 'Compression', nick: 'squeeze', list: 'Compress', short: 'COM', key: 'Charge compressed', color: HUES.ochre,
    text: 'Both valves close as the piston rises. The trapped mixture is squeezed into a smaller space, ready for the spark near the top of the stroke.' },
  { name: 'Power', nick: 'push', list: 'Power', short: 'PWR', key: 'Burning charge', color: HUES.red,
    text: 'A spark lights the compressed mixture just after top dead centre. Expanding hot gas pushes the piston down and delivers the cycle’s useful work.' },
  { name: 'Exhaust', nick: 'clear', list: 'Exhaust', short: 'EXH', key: 'Spent gas', color: HUES.grey,
    text: 'The exhaust valve opens and the rising piston sweeps burnt gas out. The intake valve begins opening near the end, ready for the next charge.' },
];

export default {
  id: 'four_stroke_engine',
  meta: {
    pageTitle: 'Four-Stroke Petrol Engine Simulator',
    fig: 'Fig. 01',
    caption: 'Single-cylinder petrol engine · cutaway cycle simulator',
    title: 'How a <em>four-stroke</em> engine works',
    lede: 'Follow the piston, valves and crank through one complete 720° cycle. Select a stroke, step the crank by hand, or watch it run.',
    titleBlock: { title: 'Four-stroke petrol engine', dwg: 'ENG-04-001', scale: 'NTS' },
    alt: 'Interactive cutaway of a single-cylinder four-stroke petrol engine',
    layout: 'sheet',
  },
  cycle: 720,
  start: 0,
  phases,
  instances: { count: 1, label: 'Engine cycle', short: 'Cycle', offset: [0] },
  driver: {
    inputLabel: 'Engine speed',
    inputHint: 'Adjust crank speed from 60 to 900 rpm.',
    input: 0.26,
    target: (x) => 60 + 840 * x,
    inputFormat: (x) => `${Math.round(60 + 840 * x)} rpm`,
    inertia: 2.2,
    degPerSec: (rpm) => rpm * 6,
  },
  speeds: [12, 4, 1],
  speed: 4,
  gauge: { max: 900, red: 750, minor: 50, major: 150, label: 'CRANK', unit: 'rpm', value: (s) => s.rate, readout: (v) => Math.round(v) },
  plot: {
    label: 'Piston travel vs crank angle',
    x: (phi) => phi / 720,
    y: (phi) => pistonTravel(phi),
    yUnit: 'travel',
    xTicks: ['0°', '360°', '720°'],
    yMin: 1.2,
  },
  chart: { label: 'Four-stroke cycle', note: 'Select a stroke above or drag the marker to scrub the 720° cycle.', markers: [{ at: 360, kind: 'spark' }] },
  layers: [
    { key: 'casing', label: 'Block + crankcase', on: true },
    { key: 'gas', label: 'Cylinder charge', on: true },
  ],
  actions: [
    { label: 'Reset', run(state) { state.playing = false; window.__sheet?.setPlaying(false); state.tween = null; state.theta = 0; } },
    { label: '−15°', run(state) { state.playing = false; window.__sheet?.setPlaying(false); state.tween = null; state.theta -= 15; } },
    { label: '+15°', run(state) { state.playing = false; window.__sheet?.setPlaying(false); state.tween = null; state.theta += 15; } },
  ],
  view: {
    target: [0, 2.05, 0],
    dir: [5.8, 3.6, 8.4],
    radius: 4.05,
    radiusFigure: 3.75,
    radiusCompact: 4.8,
    minDist: 5,
    maxDist: 28,
    box: [[-1.7, -0.15, -1.05], [1.7, 4.25, 1.2]],
  },
  compactCallouts: [1, 2, 3, 4],

  build(kit) {
    const { THREE, part, ghost, M, markLine, flash, toon } = kit;
    const root = new THREE.Group();
    const cylinder = new THREE.Group();
    root.add(cylinder);

    const mat = {
      block: toon('#3f5268'),
      alloy: toon('#aebed0'),
      piston: toon('#d5e0eb'),
      steel: toon('#798da5'),
      rod: toon('#d18a48'),
      crank: toon('#53657e'),
      intake: toon('#3aa7d9'),
      exhaust: toon('#dc7a51'),
      charge: new THREE.MeshBasicMaterial({ color: phases[0].color, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }),
      hot: new THREE.MeshBasicMaterial({ color: '#ff7548', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
      spark: toon('#ffd34d'),
    };
    const addPart = (geo, material, parent = root, opts) => { const o = part(geo, material, opts); parent.add(o); return o; };
    const cyl = (r, h, segments = 36, open = false) => new THREE.CylinderGeometry(r, r, h, segments, 1, open);
    const ring = (outer, inner, h) => new THREE.CylinderGeometry(outer, outer, h, 40, 1, true);

    // Semi-transparent sectioned block and head keep the working parts visible.
    const casing = new THREE.Group();
    root.add(casing);
    const block = ghost(new THREE.BoxGeometry(1.45, 1.65, 1.22), 18);
    block.position.set(0, 2.67, 0);
    casing.add(block);
    const head = ghost(new THREE.BoxGeometry(1.72, 0.62, 1.45), 18);
    casing.add(head);
    head.position.set(0, 3.67, 0);
    const headDeck = ghost(new THREE.BoxGeometry(1.42, 0.13, 1.2), 18);
    casing.add(headDeck);
    headDeck.position.set(0, 3.35, 0);
    const crankcase = ghost(new THREE.CylinderGeometry(0.94, 1.0, 0.92, 48, 1, true), 24);
    crankcase.position.set(0, 0.6, 0);
    casing.add(crankcase);
    const caseBase = addPart(new THREE.CylinderGeometry(0.94, 1.02, 0.12, 48), mat.block, casing, { edges: 20 });
    caseBase.position.set(0, 0.12, 0);
    const liner = addPart(ring(BORE_R + 0.035, BORE_R - 0.035, 1.55), mat.steel, casing, { edges: 20 });
    liner.position.set(0, 2.52, 0);

    // Combustion volume sits between the piston crown and the head deck.
    const gas = new THREE.Mesh(new THREE.CylinderGeometry(BORE_R - 0.05, BORE_R - 0.05, 1, 48, 1, true), mat.charge);
    cylinder.add(gas);
    const fire = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), mat.hot);
    cylinder.add(fire);

    // Slider-crank parts share one exact pin position and fixed rod length.
    const piston = new THREE.Group();
    cylinder.add(piston);
    const pistonBody = addPart(cyl(BORE_R - 0.065, 0.42), mat.piston, piston, { edges: 20 });
    const pin = addPart(new THREE.CylinderGeometry(0.105, 0.105, 1.12, 28).rotateZ(Math.PI / 2), mat.steel, piston);
    pin.position.y = 0;
    for (const y of [0.105, 0.18, 0.24]) {
      const pRing = addPart(ring(BORE_R - 0.04, BORE_R - 0.09, 0.027), mat.crank, piston, { edges: 0 });
      pRing.position.y = y;
    }

    const crank = new THREE.Group();
    cylinder.add(crank);
    const shaft = addPart(new THREE.CylinderGeometry(0.12, 0.12, 1.45, 32).rotateZ(Math.PI / 2), mat.crank, crank);
    crank.position.y = CRANK_Y;
    shaft.position.y = 0;
    const webA = addPart(new THREE.BoxGeometry(0.16, 0.82, 0.82), mat.steel, crank);
    const webB = addPart(new THREE.BoxGeometry(0.16, 0.82, 0.82), mat.steel, crank);
    webA.position.set(-0.44, 0, 0);
    webB.position.set(0.44, 0, 0);
    const crankPin = new THREE.Group();
    crank.add(crankPin);
    addPart(new THREE.CylinderGeometry(0.13, 0.13, 0.94, 32).rotateZ(Math.PI / 2), mat.crank, crankPin);
    crankPin.position.set(0, R, 0);
    const timing = markLine(0.48, 0.055);
    timing.rotation.z = -Math.PI / 2;
    timing.position.set(0, 0, 0.43);
    crank.add(timing);
    const flywheel = addPart(new THREE.CylinderGeometry(0.82, 0.82, 0.19, 52).rotateZ(Math.PI / 2), mat.crank, crank, { edges: 14 });
    flywheel.position.set(-0.68, 0, 0);

    const rod = new THREE.Group();
    cylinder.add(rod);
    const beam = addPart(new THREE.BoxGeometry(0.17, L - 0.2, 0.2).translate(0, L / 2, 0), mat.rod, rod, { edges: 22 });
    const bigEnd = addPart(cyl(0.2, 0.25, 28), mat.rod, rod);
    const smallEnd = addPart(cyl(0.125, 0.22, 28), mat.rod, rod);

    // Two poppet valves with coloured stems and visible return springs.
    function makeValve(x, material) {
      const group = new THREE.Group();
      cylinder.add(group);
      const stem = addPart(cyl(0.045, 0.54, 16), material, group, { edges: 0 });
      stem.position.y = 0.18;
      const face = addPart(new THREE.CylinderGeometry(0.15, 0.115, 0.085, 28), material, group);
      face.position.y = -0.12;
      const spring = addPart(kit.springGeometry(0.105, 8, 0.025), mat.alloy, group, { edges: 0 });
      spring.position.y = 0.35;
      const guide = addPart(cyl(0.105, 0.24, 24), mat.block, group, { edges: 18 });
      guide.position.y = 0.4;
      return { group, stem, face, spring, x };
    }
    const inlet = makeValve(-0.34, mat.intake);
    const outlet = makeValve(0.34, mat.exhaust);

    // Spark plug, ceramic insulator, electrode and a small flash at ignition.
    const plug = new THREE.Group();
    cylinder.add(plug);
    plug.position.set(0, 3.73, 0.34);
    const plugBody = addPart(cyl(0.105, 0.35, 24), mat.alloy, plug);
    plugBody.position.y = 0.08;
    const ceramic = addPart(cyl(0.072, 0.38, 24), toon('#ecf4ff'), plug);
    ceramic.position.y = 0.39;
    const electrode = addPart(cyl(0.026, 0.14, 16), mat.spark, plug, { edges: 0 });
    electrode.position.y = -0.16;
    const spark = flash(0.3);
    spark.position.set(0, 3.39, 0.34);
    cylinder.add(spark);

    // A simple inlet/exhaust port pair makes gas exchange legible in section.
    const portGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.9, 28, 1, true).rotateX(Math.PI / 2);
    const inletPort = addPart(portGeo, mat.intake, casing, { edges: 18 });
    inletPort.position.set(-0.78, 3.56, -0.12);
    const exhaustPort = addPart(portGeo, mat.exhaust, casing, { edges: 18 });
    exhaustPort.position.set(0.78, 3.56, -0.12);

    function pose(theta) {
      const phi = mod(theta, 720);
      const a = theta * D2R;
      crank.rotation.z = a;
      const crankX = -R * Math.sin(a);
      const crankY = CRANK_Y + R * Math.cos(a);
      const pinY = pistonPin(phi);
      const dy = pinY - crankY;
      const rodAngle = Math.atan2(crankX, dy);
      // throw is fixed on the crank's local throw radius; the crank group rotates it.
      bigEnd.position.set(0, 0, 0);
      rod.position.set(crankX, crankY, 0);
      rod.rotation.z = rodAngle;
      smallEnd.position.set(0, L, 0);
      piston.position.set(0, pinY, 0);
      pistonBody.position.y = 0.08;

      const li = intakeLift(phi);
      const le = exhaustLift(phi);
      inlet.group.position.set(inlet.x, 3.34 + li, 0);
      outlet.group.position.set(outlet.x, 3.34 + le, 0);
      inlet.spring.scale.y = Math.max(0.38, 1 - li / VALVE_LIFT * 0.42);
      outlet.spring.scale.y = Math.max(0.38, 1 - le / VALVE_LIFT * 0.42);
      inlet.spring.position.y = 0.35 - li * 0.45;
      outlet.spring.position.y = 0.35 - le * 0.45;

      const crown = pinY + PIN_TO_CROWN;
      const volume = Math.max(0.13, CHAMBER_FLOOR - crown);
      gas.position.set(0, crown + volume / 2, 0);
      gas.scale.y = volume;
      const power = smooth(356, 375, phi) * (1 - smooth(540, 555, phi));
      fire.position.set(0, crown + volume * 0.48, 0);
      fire.scale.setScalar(0.15 + power * 0.85);
      fire.material.opacity = 0.1 + power * 0.42;
      mat.charge.color.set(phases[0].color).lerp(new THREE.Color(phases[1].color), smooth(175, 360, phi));
      mat.charge.color.lerp(new THREE.Color(phases[2].color), power * 0.62);
      mat.charge.opacity = 0.2 + power * 0.16;
      spark.scale.setScalar(0.001 + 0.5 * (1 - smooth(360, 378, phi)) * smooth(354, 360, phi));
      spark.material.opacity = clamp01((1 - smooth(360, 379, phi)) * smooth(354, 360, phi));
    }

    const worldAt = (obj, x, y, z = 0) => obj.localToWorld(new THREE.Vector3(x, y, z));
    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'casing') casing.visible = on;
        if (key === 'gas') { gas.visible = on; fire.visible = on; }
      },
      callouts: [
        { n: 1, name: 'Cylinder head', at: (v) => v.copy(worldAt(head, 0, 0.24, 0.56)) },
        { n: 2, name: 'Spark plug', at: (v) => v.copy(worldAt(plug, 0, 0.58, 0)) },
        { n: 3, name: 'Inlet valve', at: (v) => v.copy(worldAt(inlet.group, 0, -0.12, 0)) },
        { n: 4, name: 'Exhaust valve', at: (v) => v.copy(worldAt(outlet.group, 0, -0.12, 0)) },
        { n: 5, name: 'Cylinder liner', at: (v) => v.set(-0.49, 2.55, 0.28) },
        { n: 6, name: 'Piston', at: (v) => v.copy(worldAt(piston, 0, 0.12, 0.46)) },
        { n: 7, name: 'Connecting rod', at: (v) => v.copy(worldAt(rod, 0, L * 0.48, 0)) },
        { n: 8, name: 'Crankshaft', at: (v) => v.copy(worldAt(crankPin, 0, 0, 0)) },
        { n: 9, name: 'Crankcase', at: (v) => v.set(-0.78, 0.42, 0.42) },
        { n: 10, name: 'Inlet port', at: (v) => v.set(-0.82, 3.56, -0.42) },
        { n: 11, name: 'Exhaust port', at: (v) => v.set(0.82, 3.56, -0.42) },
        { n: 12, name: 'Flywheel', at: (v) => v.set(-0.68, CRANK_Y - 0.45, 0.35) },
      ],
      readouts: [
        { label: 'Crank angle', value: ({ phi }) => `${Math.round(phi)}° / 720°` },
        { label: 'Piston position', value: ({ phi }) => `${pistonTravel(phi).toFixed(2)} × stroke` },
        { label: 'Intake valve', value: ({ phi }) => intakeLift(phi) > 0.004 ? { text: `OPEN · ${Math.round(intakeLift(phi) / VALVE_LIFT * 100)}%`, cls: 'on' } : 'Closed' },
        { label: 'Exhaust valve', value: ({ phi }) => exhaustLift(phi) > 0.004 ? { text: `OPEN · ${Math.round(exhaustLift(phi) / VALVE_LIFT * 100)}%`, cls: 'hot' } : 'Closed' },
        { label: 'Ignition', value: ({ phi }) => phi >= 356 && phi < 378 ? { text: 'SPARK', cls: 'hot' } : phi < 360 ? `${Math.round(360 - phi)}° to TDC` : 'off' },
      ],
    };
  },
};
