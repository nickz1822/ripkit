// RipKit 3D bike viewer. Source file: run `npm run build:3d` (see README) to make ../bike3d.js.
// It is an illustrative, simplified model — proportions are approximate, not CAD-accurate.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Per-bike proportions (meters-ish). rF/rR = wheel radius, tF/tR = tire thickness.
const SPECS = {
  surron:   { style:'spar', wb:1.12, rF:0.285, rR:0.285, tF:0.045, tR:0.055, frame:0x9ab852, plastic:0x1a1a1a, accent:0xff4d00, fork:0.62, rake:26, seat:'mx',   bat:[0.34,0.22,0.17], motor:0.095, bars:0.78 },
  talaria:  { style:'spar', wb:1.18, rF:0.30,  rR:0.285, tF:0.05,  tR:0.06,  frame:0x2a2d33, plastic:0x2979ff, accent:0x2979ff, fork:0.66, rake:26, seat:'mx',   bat:[0.36,0.23,0.17], motor:0.10,  bars:0.80, gearbox:true },
  eridepro: { style:'spar', shroud:true, wb:1.22, rF:0.30,  rR:0.30,  tF:0.05,  tR:0.06,  frame:0x1d1f22, plastic:0x00c853, accent:0x00c853, fork:0.68, rake:27, seat:'mx',   bat:[0.40,0.24,0.18], motor:0.11,  bars:0.82 },
  super73:  { style:'cruiser', wb:1.25, rF:0.255, rR:0.255, tF:0.085, tR:0.095, frame:0x1c1c1c, plastic:0x1c1c1c, accent:0xff9100, fork:0.56, rake:30, seat:'banana', bat:[0.50,0.17,0.12], motor:0.10,  bars:0.80, fat:true, barRise:0.1, barBack:0.06, lamp:0.07 },
  '79moto': { style:'spar', wb:1.15, rF:0.30,  rR:0.285, tF:0.045, tR:0.055, frame:0xd9dde2, plastic:0xe6c040, accent:0xe6c040, fork:0.66, rake:26, seat:'mx',   bat:[0.36,0.22,0.17], motor:0.10,  bars:0.80 },
};

const GOLD = 0xd4a017, RED = 0xe53935, STEEL = 0x8a9099, BLACK = 0x121212;

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.35, ...opts });
}

// Cylinder between two points
function beam(a, b, r, m, comp) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const g = new THREE.CylinderGeometry(r, r, len, 12);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  mesh.userData.comp = comp;
  return mesh;
}
function box(w, h, d, m, pos, comp) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(...pos);
  mesh.userData.comp = comp;
  return mesh;
}

// Wheel: knobby tire, rim, crossed spokes, hub, brake rotor. Axis along z.
function wheel(r, tire, up, fat, rotorUp) {
  const g = new THREE.Group();
  const tubeR = tire * 0.55;
  const tireW = fat ? tire * 1.05 : tire * 0.9;
  const tireMesh = new THREE.Mesh(new THREE.TorusGeometry(r - tubeR, tubeR, 14, 48), mat(0x101010, { roughness: 0.95, metalness: 0 }));
  tireMesh.scale.z = tireW / tubeR;
  tireMesh.userData.comp = 'wheels';
  g.add(tireMesh);
  // tread knobs, zig-zag rows
  const N = 44;
  const knobGeo = new THREE.BoxGeometry(0.012, tubeR * 0.7, tireW * 0.55);
  const knobs = new THREE.InstancedMesh(knobGeo, mat(0x0a0a0a, { roughness: 1, metalness: 0 }), N * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let k = 0;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < N; i++) {
      const ang = ((i + row * 0.5) / N) * Math.PI * 2;
      const rr = r - tubeR + tubeR * 0.95 + 0.002;
      v.set(Math.cos(ang) * rr, Math.sin(ang) * rr, (row ? 1 : -1) * tireW * 0.28);
      e.set(0, 0, ang + Math.PI / 2 + (row ? 0.22 : -0.22));
      q.setFromEuler(e);
      m4.compose(v, q, one);
      knobs.setMatrixAt(k++, m4);
    }
  }
  knobs.userData.comp = 'wheels';
  g.add(knobs);
  const rimR = r - tire * 1.05;
  const rimM = mat(up ? GOLD : STEEL, { metalness: 0.85, roughness: 0.28, ...(up ? { emissive: GOLD, emissiveIntensity: 0.15 } : {}) });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.012, 8, 48), rimM);
  rim.userData.comp = 'wheels';
  g.add(rim);
  // crossed spokes (hub flange -> rim, alternating side and lean)
  const spokeM = mat(0xdadde2, { metalness: 0.9, roughness: 0.3 });
  const hubR = 0.045, SP = 20;
  for (let i = 0; i < SP; i++) {
    for (const side of [-1, 1]) {
      const a0 = (i / SP) * Math.PI * 2 + (side > 0 ? 0 : Math.PI / SP);
      const a1 = a0 + side * 0.32;
      g.add(beam([Math.cos(a0) * hubR, Math.sin(a0) * hubR, side * 0.035], [Math.cos(a1) * rimR, Math.sin(a1) * rimR, 0], 0.0022, spokeM, 'wheels'));
    }
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 16), mat(STEEL, { metalness: 0.8 }));
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(rotorUp ? 0.115 : 0.09, rotorUp ? 0.115 : 0.09, 0.005, 32), mat(0xc4c9cf, { metalness: 0.95, roughness: 0.25, ...(rotorUp ? { emissive: 0xffffff, emissiveIntensity: 0.1 } : {}) }));
  rotor.rotation.x = Math.PI / 2;
  rotor.position.z = 0.055;
  rotor.userData.comp = 'brakes';
  g.add(rotor);
  return g;
}

// A fender: an open arc of cylinder around a wheel. Angles in degrees: 0 = straight up, positive = forward.
function fender(r, width, fromDeg, toDeg, m, comp) {
  const start = Math.PI - (toDeg * Math.PI) / 180;
  const len = ((toDeg - fromDeg) * Math.PI) / 180;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, width, 24, 1, true, start, len), new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide }));
  mesh.rotation.x = Math.PI / 2;
  mesh.userData.comp = comp;
  return mesh;
}

export function buildBike(bikeKey, flags = {}) {
  const S = SPECS[bikeKey] || SPECS.surron;
  const f = (k) => !!flags[k];
  const root = new THREE.Group();
  const accent = S.accent;
  const frameM = mat(S.frame, { metalness: 0.6, roughness: 0.4 });
  const plasticM = mat(f('body') ? accent : S.plastic, { roughness: 0.6, metalness: 0.1 });
  const darkM = mat(BLACK, { roughness: 0.8, metalness: 0.2 });

  const rearX = -S.wb / 2, frontX = S.wb / 2;
  const rearY = S.rR, frontY = S.rF;

  // Wheels (rolled so axis is z; Torus default lies in XY plane which is what we want)
  const rw = wheel(S.rR, S.tR, f('wheels'), S.fat, f('brakes'));
  rw.position.set(rearX, rearY, 0);
  const fw = wheel(S.rF, S.tF, f('wheels'), S.fat, f('brakes'));
  fw.position.set(frontX, frontY, 0);
  root.add(rw, fw);

  // Fork geometry
  const rake = (S.rake * Math.PI) / 180;
  const forkLen = S.fork;
  const head = [frontX - Math.sin(rake) * forkLen, frontY + Math.cos(rake) * forkLen, 0];
  const forkM = mat(f('suspension') ? 0xffc400 : 0xa8801f, { metalness: 0.9, roughness: 0.25, ...(f('suspension') ? { emissive: 0xffa800, emissiveIntensity: 0.25 } : {}) });
  const forkLower = mat(f('suspension') ? 0x2a2a2a : 0xaeb4bb, { metalness: 0.85, roughness: 0.3 });
  for (const z of [-0.07, 0.07]) {
    const upper = [frontX - Math.sin(rake) * forkLen * 0.55, frontY + Math.cos(rake) * forkLen * 0.55, z];
    root.add(beam([frontX, frontY, z], upper, 0.016, forkLower, 'suspension'));
    root.add(beam(upper, [head[0], head[1], z * 0.9], f('suspension') ? 0.02 : 0.018, forkM, 'suspension'));
  }
  root.add(box(0.05, 0.03, 0.18, frameM, [head[0] + 0.01, head[1] - 0.03, 0], 'frame'));
  // front brake caliper
  root.add(box(0.045, 0.07, 0.03, mat(f('brakes') ? RED : 0x555a60), [frontX - 0.045, frontY + 0.06, 0.075], 'brakes'));
  // front fender: long arc over the front wheel
  const ffen = fender(S.rF + 0.035, 0.1, -30, 75, plasticM, 'body');
  ffen.position.set(frontX, frontY, 0);
  root.add(ffen);
  // number plate
  const plate = box(0.025, 0.2, 0.17, plasticM, [head[0] + 0.075, head[1] - 0.03, 0], 'body');
  plate.rotation.z = rake;
  root.add(plate);

  // Handlebar
  const barM = mat(f('controls') ? accent : 0x2c2c2c, { metalness: 0.7 });
  const barW = S.bars * (f('controls') ? 1.06 : 1);
  const barTop = [head[0] - 0.04 - (S.barBack || 0), head[1] + 0.07 + (S.barRise || 0), 0];
  root.add(beam([head[0], head[1], 0], barTop, 0.018, frameM, 'frame'));
  root.add(beam([barTop[0], barTop[1], -barW / 2], [barTop[0], barTop[1], barW / 2], 0.012, barM, 'controls'));
  for (const z of [-barW / 2, barW / 2]) root.add(beam([barTop[0], barTop[1], z * 0.93], [barTop[0], barTop[1], z * 1.06], 0.017, darkM, 'controls'));
  if (f('controller')) root.add(box(0.07, 0.05, 0.06, mat(accent, { emissive: accent, emissiveIntensity: 0.4 }), [barTop[0] + 0.02, barTop[1] + 0.03, 0.0], 'controller'));

  // Headlight (on the number plate)
  const lightOn = f('lights');
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(S.lamp || 0.045, S.lamp || 0.045, 0.04, 20), mat(lightOn ? 0xfff2b0 : 0x333333, { emissive: lightOn ? 0xffe27a : 0x000000, emissiveIntensity: lightOn ? 0.9 : 0 }));
  lamp.rotation.z = Math.PI / 2;
  lamp.position.set(head[0] + 0.09, head[1] + 0.04, 0);
  lamp.userData.comp = 'lights';
  root.add(lamp);

  // Frame: battery box + spine
  const bs = f('battery') ? [S.bat[0] * 1.28, S.bat[1] * 1.12, S.bat[2] * 1.08] : S.bat;
  const batC = [0.0, Math.max(S.rR, S.rF) + 0.17 + (S.fat ? 0.04 : 0), 0];
  const bat = box(bs[0], bs[1], bs[2], mat(f('battery') ? accent : 0x2b2e33, f('battery') ? { emissive: accent, emissiveIntensity: 0.35 } : {}), batC, 'battery');
  root.add(bat);
  // battery side plates / cell look
  for (const z of [-1, 1]) root.add(box(bs[0] * 0.96, bs[1] * 0.9, 0.01, mat(0x0c0c0c), [batC[0], batC[1], z * (bs[2] / 2 + 0.003)], 'battery'));

  // ── Frame: each bike gets its own style ───────────────────────────────────
  const pivot = [rearX + 0.36, rearY + 0.08, 0];
  const bx0 = batC[0] - bs[0] / 2, bx1 = batC[0] + bs[0] / 2, by0 = batC[1] - bs[1] / 2, by1 = batC[1] + bs[1] / 2;
  const plateZ = (z, depth) => (z > 0 ? bs[2] / 2 + 0.004 : -bs[2] / 2 - 0.004 - depth);
  const plateGeo = (shape) => new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
  const poly = (pts) => { const sh = new THREE.Shape(); pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]))); sh.closePath(); return sh; };
  const holePath = (pts) => { const h = new THREE.Path(); pts.forEach((p, i) => (i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1]))); h.closePath(); return h; };
  const addPlates = (shape) => {
    const geo = plateGeo(shape);
    for (const z of [-1, 1]) { const mesh = new THREE.Mesh(geo, frameM); mesh.position.z = plateZ(z, 0.03); mesh.userData.comp = 'frame'; root.add(mesh); }
  };
  const headBlock = box(0.07, 0.11, 0.24, frameM, [head[0] - 0.02, head[1] - 0.05, 0], 'frame');
  headBlock.rotation.z = rake;
  root.add(headBlock);

  if (S.style === 'cruiser') {
    // Super73: boxy aluminium battery frame, top tube + down tube, rear triangle
    const m = 0.04;
    const outer = poly([[bx1 + m, by0 - m], [bx0 - m, by0 - m], [bx0 - m, by1 + m], [bx1 + m, by1 + m]]);
    outer.holes.push(holePath([[bx0 + 0.012, by0 + 0.012], [bx1 - 0.012, by0 + 0.012], [bx1 - 0.012, by1 - 0.012], [bx0 + 0.012, by1 - 0.012]]));
    addPlates(outer);
    for (const z of [-0.06, 0.06]) {
      root.add(beam([head[0], head[1] - 0.04, z], [bx1 + m, by1, z], 0.02, frameM, 'frame'));          // top tube
      root.add(beam([head[0] - 0.02, head[1] - 0.14, z], [bx1 + m, by0, z], 0.02, frameM, 'frame'));   // down tube
      root.add(beam([bx0 - m, by0, z], pivot, 0.018, frameM, 'frame'));                                 // chainstay side
      root.add(beam([bx0 - m, by1, z], [rearX + 0.1, by1 + 0.08, z * 0.9], 0.016, frameM, 'frame'));   // seat stay
      root.add(beam([pivot[0] + 0.02, pivot[1] + 0.02, z], [bx0 - m, by1, z], 0.016, frameM, 'frame'));
    }
  } else {
    // Dirt-bike style: cast twin-spar plates with a battery window and a triangular gusset window
    const m = 0.05;
    const H1 = [head[0] + 0.03, head[1] + 0.02], H2 = [head[0] - 0.06, head[1] - 0.1];
    const outer = poly([
      [bx1 + m, by0 - m], [bx0 - 0.02, by0 - m], [pivot[0] + 0.04, pivot[1] - 0.04], [pivot[0] - 0.05, pivot[1] + 0.045],
      [bx0 - m, by1 + m], H1, H2,
    ]);
    outer.holes.push(holePath([[bx0 + 0.012, by0 + 0.012], [bx1 - 0.012, by0 + 0.012], [bx1 - 0.012, by1 - 0.012], [bx0 + 0.012, by1 - 0.012]]));
    // triangular window above the battery
    const Rx = bx0 - m, Ry = by1 + m;
    const top = (x) => Ry + ((H1[1] - Ry) * (x - Rx)) / (H1[0] - Rx);
    const xA = bx0 + 0.14, xB = bx1 + 0.02, yb = by1 + 0.035;
    if (top(xB) - 0.04 > yb + 0.05) outer.holes.push(holePath([[xA, yb], [xB, yb], [xB, top(xB) - 0.04]]));
    addPlates(outer);
    for (const z of [-0.06, 0.06]) { // slim subframe rails to the tail
      root.add(beam([bx0 - m, by1 + m - 0.02, z], [rearX + 0.1, by1 + 0.1, z * 0.9], 0.013, frameM, 'frame'));
    }
    if (S.shroud) { // big tank/battery shroud (E Ride Pro)
      const sh = box(bs[0] * 0.95, 0.1, bs[2] + 0.1, plasticM, [batC[0] + 0.07, by1 + 0.075, 0], 'body');
      sh.rotation.z = -0.12;
      root.add(sh);
    }
  }

  // Swingarm: curved side plates with a cross-brace
  const swingM = mat(S.frame, { metalness: 0.7, roughness: 0.35 });
  {
    const mx = (pivot[0] + rearX) / 2, my = (pivot[1] + rearY) / 2;
    const sw = poly([
      [pivot[0], pivot[1] - 0.035], [pivot[0] + 0.05, pivot[1] + 0.035], [mx, my + 0.085], [rearX + 0.04, rearY + 0.035],
      [rearX, rearY - 0.03], [mx - 0.02, my - 0.0],
    ]);
    const geo = new THREE.ExtrudeGeometry(sw, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 });
    for (const z of [-1, 1]) { const mesh = new THREE.Mesh(geo, swingM); mesh.position.z = z > 0 ? 0.062 : -0.084; mesh.userData.comp = 'frame'; root.add(mesh); }
    root.add(beam([mx + 0.02, my + 0.04, -0.07], [mx + 0.02, my + 0.04, 0.07], 0.016, swingM, 'frame'));
  }

  // Rear shock
  const shockTop = [batC[0] - bs[0] / 2 - 0.02, batC[1] + bs[1] / 2 + 0.02, 0];
  const shockBot = [pivot[0] - 0.2, pivot[1] + 0.02, 0];
  root.add(beam(shockBot, shockTop, 0.022, mat(f('suspension') ? GOLD : 0x3a3a3a, { metalness: 0.8 }), 'suspension'));
  root.add(beam([shockBot[0] * 0.2 + shockTop[0] * 0.8, shockBot[1] * 0.2 + shockTop[1] * 0.8, 0], [shockBot[0] * 0.75 + shockTop[0] * 0.25, shockBot[1] * 0.75 + shockTop[1] * 0.25, 0], 0.032, mat(f('suspension') ? RED : 0xaaaaaa), 'suspension'));

  // Motor + (Talaria) gearbox
  const mR = S.motor * (f('motor') ? 1.18 : 1);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(mR, mR, 0.16, 28), mat(f('motor') ? accent : 0x555a62, { metalness: 0.75, roughness: 0.35, ...(f('motor') ? { emissive: accent, emissiveIntensity: 0.3 } : {}) }));
  motor.rotation.x = Math.PI / 2;
  motor.position.set(batC[0] - bs[0] / 2 + 0.08, batC[1] - bs[1] / 2 - 0.045, 0);
  motor.userData.comp = 'motor';
  root.add(motor);
  if (f('motor')) {
    for (let i = 0; i < 5; i++) { // cooling fins
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(mR * 1.08, mR * 1.08, 0.006, 28), mat(0x222222, { metalness: 0.8 }));
      fin.rotation.x = Math.PI / 2;
      fin.position.set(motor.position.x, motor.position.y, -0.065 + i * 0.03);
      fin.userData.comp = 'motor';
      root.add(fin);
    }
  }
  if (S.gearbox) root.add(box(0.14, 0.1, 0.1, mat(0x3d424a, { metalness: 0.7 }), [motor.position.x - 0.1, motor.position.y - 0.01, 0.0], 'drivetrain'));

  // Controller box on the frame
  const ctrl = box(0.12, 0.05, 0.1, mat(f('controller') ? accent : 0x222222, f('controller') ? { emissive: accent, emissiveIntensity: 0.5 } : {}), [batC[0] - bs[0] / 2 + 0.02, batC[1] + bs[1] / 2 + 0.035, 0], 'controller');
  root.add(ctrl);

  // Chain + sprockets
  const chainM = mat(f('drivetrain') ? accent : 0x2c2c2c, { metalness: 0.9, roughness: 0.3 });
  const spr = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 20), mat(f('drivetrain') ? accent : STEEL, { metalness: 0.9 }));
  spr.rotation.x = Math.PI / 2; spr.position.set(rearX, rearY, -0.06); spr.userData.comp = 'drivetrain'; root.add(spr);
  const chainA = [motor.position.x - 0.01, motor.position.y - 0.02, -0.07];
  root.add(beam(chainA, [rearX, rearY + 0.055, -0.065], 0.006, chainM, 'drivetrain'));
  root.add(beam([chainA[0], chainA[1] - 0.04, chainA[2]], [rearX, rearY - 0.055, -0.065], 0.006, chainM, 'drivetrain'));

  // Rear brake caliper
  root.add(box(0.045, 0.07, 0.03, mat(f('brakes') ? RED : 0x555a60), [rearX + 0.07, rearY - 0.03, 0.075], 'brakes'));

  // Seat sits on a subframe above the battery
  const seatM = mat(f('seat') ? accent : 0x161616, { roughness: 0.85, metalness: 0.05 });
  const seatY = batC[1] + bs[1] / 2 + 0.1 + (f('seat') ? 0.03 : 0);
  const seatX = batC[0] - 0.13;
  const seatLen = S.seat === 'banana' ? 0.7 : 0.66;
  const sw = S.seat === 'banana' ? 0.18 : 0.15;
  const prof = new THREE.Shape();
  prof.moveTo(-seatLen / 2, 0); prof.lineTo(seatLen / 2, 0); prof.lineTo(seatLen / 2 + 0.02, 0.045);
  prof.quadraticCurveTo(seatLen / 2 - 0.06, 0.085, seatLen / 2 - 0.2, 0.075);
  prof.lineTo(-seatLen / 2 + 0.12, 0.08); prof.quadraticCurveTo(-seatLen / 2 - 0.02, 0.085, -seatLen / 2, 0.04); prof.closePath();
  const seatGeo = new THREE.ExtrudeGeometry(prof, { depth: sw, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 3 });
  seatGeo.translate(0, 0, -sw / 2);
  const seat = new THREE.Mesh(seatGeo, seatM);
  seat.position.set(seatX, seatY - 0.03, 0);
  seat.userData.comp = 'seat';
  seat.rotation.z = 0.03;
  root.add(seat);
  if (S.seat === 'banana') root.add(box(0.1, 0.12, 0.17, seatM, [seatX - seatLen / 2 - 0.02, seatY + 0.05, 0], 'seat'));
  else { const tail = box(0.26, 0.025, 0.12, plasticM, [seatX - seatLen / 2 - 0.02, seatY + 0.01, 0], 'body'); tail.rotation.z = 0.22; root.add(tail); }
  for (const z of [-0.06, 0.06]) {
    root.add(beam([batC[0] - bs[0] / 2 + 0.03, batC[1] + bs[1] / 2, z], [seatX - seatLen / 2 + 0.08, seatY - 0.04, z], 0.012, frameM, 'frame'));
    root.add(beam([batC[0] + bs[0] / 2 - 0.05, batC[1] + bs[1] / 2, z], [batC[0] + bs[0] / 2 - 0.05, seatY - 0.04, z], 0.012, frameM, 'frame'));
  }
  // Side number plate / body panel
  if (S.seat !== 'banana') for (const z of [-1, 1]) root.add(box(0.28, 0.2, 0.012, plasticM, [batC[0] + 0.0, batC[1] + 0.0, z * (bs[2] / 2 + 0.03)], 'body'));
  // Rear fender: short arc above the rear wheel
  const rfen = fender(S.rR + 0.03, 0.1, -75, -10, plasticM, 'body');
  rfen.position.set(rearX, rearY, 0);
  root.add(rfen);

  // Pedals (Super73 is an e-bike with a crankset)
  if (S.style === 'cruiser') {
    const cx = bx0 + 0.06, cy = by0 - 0.07;
    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 16), mat(STEEL, { metalness: 0.8 }));
    crank.rotation.x = Math.PI / 2; crank.position.set(cx, cy, 0); root.add(crank);
    for (const z of [-1, 1]) {
      const end = [cx + z * 0.0 + (z > 0 ? 0.1 : -0.1), cy + (z > 0 ? -0.07 : 0.07), z * 0.13];
      root.add(beam([cx, cy, z * 0.1], end, 0.01, mat(STEEL, { metalness: 0.8 }), 'frame'));
      root.add(box(0.1, 0.018, 0.06, darkM, [end[0], end[1], z * 0.15], 'frame'));
    }
  }

  // Footpegs
  for (const z of [-1, 1]) root.add(beam([pivot[0] + 0.15, pivot[1] - 0.05, z * 0.1], [pivot[0] + 0.15, pivot[1] - 0.05, z * 0.19], 0.012, mat(STEEL), 'frame'));

  // Centre the whole bike
  const bb = new THREE.Box3().setFromObject(root);
  const c = bb.getCenter(new THREE.Vector3());
  root.position.set(-c.x, 0, 0);
  const holder = new THREE.Group();
  holder.add(root);
  holder.userData.size = bb.getSize(new THREE.Vector3());
  return holder;
}

export function createViewer(canvas) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); }
  catch (e) { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  try {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  } catch (e) { /* lighting below still works */ }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x222233, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 2.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff7a3a, 1.2); rim.position.set(-3, 1.5, -2); scene.add(rim);
  // ground
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1.35, 64), new THREE.MeshBasicMaterial({ color: 0x17171b }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.002; scene.add(ground);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.31, 1.35, 64), new THREE.MeshBasicMaterial({ color: 0xff4d00, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.001; scene.add(ring);

  // soft contact shadow under the bike
  {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.55), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.003; scene.add(sh);
  }
  let bike = null, yaw = -0.6, pitch = 0.18, dist = 2.7, auto = true, hl = null, hlT = 0;
  const target = new THREE.Vector3(0, 0.38, 0);

  function setBike(key, flags) {
    if (bike) {
      scene.remove(bike);
      bike.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    }
    bike = buildBike(key, flags);
    scene.add(bike);
  }
  function highlight(comp) { hl = comp; hlT = performance.now(); }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function frame() {
    resize();
    if (auto) yaw += 0.004;
    const d = dist * Math.max(1, 1.35 / camera.aspect);
    camera.position.set(
      target.x + d * Math.cos(pitch) * Math.sin(yaw),
      target.y + d * Math.sin(pitch),
      target.z + d * Math.cos(pitch) * Math.cos(yaw));
    camera.lookAt(target);
    if (bike) {
      const on = hl && performance.now() - hlT < 1800;
      const pulse = 0.5 + 0.5 * Math.sin((performance.now() - hlT) / 120);
      bike.traverse((o) => {
        if (!o.isMesh || !o.material.emissive) return;
        if (o.userData.base === undefined) o.userData.base = o.material.emissiveIntensity || 0;
        const hit = on && o.userData.comp === hl;
        if (hit && o.material.emissive.getHex() === 0) o.material.emissive.setHex(0xff4d00);
        o.material.emissiveIntensity = hit ? 0.4 + pulse * 0.8 : o.userData.base;
      });
    }
    renderer.render(scene, camera);
  }
  let raf = 0, running = false;
  function loop() { if (!running) return; frame(); raf = requestAnimationFrame(loop); }
  function start() { if (!running) { running = true; loop(); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  // Drag to rotate, wheel / pinch to zoom
  const pts = new Map(); let lastPinch = 0;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); auto = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const [px, py] = pts.get(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) {
      yaw -= (e.clientX - px) * 0.008;
      pitch = Math.max(0.02, Math.min(1.2, pitch + (e.clientY - py) * 0.006));
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (lastPinch) dist = Math.max(1.8, Math.min(5, dist - (d - lastPinch) * 0.01));
      lastPinch = d;
    }
  });
  const up = (e) => { pts.delete(e.pointerId); lastPinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.max(1.8, Math.min(5, dist + e.deltaY * 0.003)); auto = false; }, { passive: false });

  return { setBike, highlight, start, stop, frame, setAuto: (v) => { auto = v; }, setAngle: (y, p) => { yaw = y; pitch = p; auto = false; } };
}
