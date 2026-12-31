/** Coupled rotational-inertia flap ODE, deformable multi-node fiber laundry & dashed trajectory vectors. */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ClothNode {
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  radius: number;
}

export interface LaundrySimState {
  timeS: number;
  flapAngleDeg: number;
  flapOmegaRadS: number;
  compressionRatio: number; // 0 = uncompressed, 1 = max fiber compression on lid
  impactFactor: number;     // 0..1 instantaneous lid impact impulse
  slamFactor: number;       // 0..1 instantaneous end-stop slam impulse
  phaseLabel: string;
  nodes: ClothNode[];
  basketHit: boolean;
  basketOffsetMm: number;
  releasedFromLid: boolean;
}

export interface LaundrySimConfig {
  readonly pipeIdMm: number;
  readonly hingeXMm: number;
  readonly maxOpenAngleDeg: number;   // adjustable mechanical end-stop (45..95 deg)
  readonly basketDropM: number;       // distance below outlet (default 2.25 m)
  readonly laundryMassKg: number;     // 10..15 kg default
  readonly dropHeightM: number;       // 5.0 m default
  readonly counterweightMassKg: number;
  readonly bulletLengthMm: number;
  readonly bumperEnabled: boolean;
  readonly torsionSpringEnabled: boolean;
  readonly frictionFactor: number;    // chute drag/friction factor (0.82)
}

/** Visual vertical scale compressing 2.25 m basket distance neatly into the 3D CAD viewport. */
export const BASKET_VISUAL_SCALE = 0.22;
export const BASKET_HALF_WIDTH_MM = 240;

export function createInitialLaundryState(cfg: LaundrySimConfig): LaundrySimState {
  const startZ = 210;
  const nodes: ClothNode[] = [];
  const count = 14;
  // Arrange deformable textile bundle as a flexible vertical fiber chain + radial folds
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const radial = (i % 3 - 1) * Math.min(34, cfg.pipeIdMm * 0.14);
    const yOff = ((i % 2) * 2 - 1) * 18 * Math.sin(t * Math.PI);
    const z = startZ + i * 15;
    nodes.push({
      x: radial,
      y: yOff,
      z,
      px: radial,
      py: yOff,
      pz: z,
      radius: 22 - Math.abs(t - 0.5) * 10,
    });
  }
  return {
    timeS: 0,
    flapAngleDeg: 0,
    flapOmegaRadS: 0,
    compressionRatio: 0,
    impactFactor: 0,
    slamFactor: 0,
    phaseLabel: 'Bereit (Ruhelage)',
    nodes,
    basketHit: true,
    basketOffsetMm: 0,
    releasedFromLid: false,
  };
}

/** Step coupled deformable textile bundle + rigid-body lid inertia ODE by dt seconds. */
export function stepLaundrySimulation(s: LaundrySimState, cfg: LaundrySimConfig, dtRaw: number): void {
  const dt = Math.max(0.002, Math.min(0.025, dtRaw));
  s.timeS += dt;

  // Scaled effective entry speed matching 5 m fall physics visually while staying readable
  const vReal = Math.sqrt(2 * 9.80665 * Math.max(0.5, cfg.dropHeightM)) * cfg.frictionFactor;
  const gSim = 980.0; // mm/s^2 visually tuned for clear compression & inertia delay
  const lidAngleRad = (s.flapAngleDeg * Math.PI) / 180;
  const lidNx = Math.sin(lidAngleRad);
  const lidNz = Math.cos(lidAngleRad);

  // Coupled rotational inertia of lid + counterweight barrel
  const cwArmM = (20 + cfg.bulletLengthMm * 0.62) * 0.001;
  const jFlap = Math.max(0.04, 0.028 + cfg.counterweightMassKg * cwArmM * cwArmM);
  const tClosing = (cfg.counterweightMassKg * 9.80665 * cwArmM * Math.cos(lidAngleRad + 0.26))
    + (cfg.torsionSpringEnabled ? 0.55 + 0.35 * lidAngleRad : 0);

  let contactCount = 0;
  let totalLidTorque = 0;
  let maxPenetration = 0;

  // 1) Verlet integration for flexible textile nodes
  const damping = 0.985;
  for (let i = 0; i < s.nodes.length; i++) {
    const n = s.nodes[i]!;
    const vx = (n.x - n.px) * damping;
    const vy = (n.y - n.py) * damping;
    const vz = (n.z - n.pz) * damping;
    n.px = n.x;
    n.py = n.y;
    n.pz = n.z;
    // Slight initial downward velocity representing 5 m chute entry
    const entryBoost = s.timeS < 0.14 ? -vReal * 45 * dt : 0;
    n.x += vx;
    n.y += vy;
    n.z += vz - gSim * dt * dt + entryBoost * dt;
  }

  // 2) Flexible fiber distance constraints (allows visible axial compression, prevents rigid lock)
  const restLen = 15.0;
  for (let iter = 0; iter < 4; iter++) {
    for (let i = 0; i < s.nodes.length - 1; i++) {
      const a = s.nodes[i]!;
      const b = s.nodes[i + 1]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dy, dz) || 1e-4;
      // Softer under compression (simulates compressible fabric!) than tension
      const stiffness = dist < restLen ? 0.22 : 0.48;
      const diff = ((dist - restLen) / dist) * stiffness;
      a.x += dx * diff * 0.5;
      a.y += dy * diff * 0.5;
      a.z += dz * diff * 0.5;
      b.x -= dx * diff * 0.5;
      b.y -= dy * diff * 0.5;
      b.z -= dz * diff * 0.5;
    }
  }

  // 3) Lid contact, fabric compression, deflection & chute wall containment
  const rPipe = cfg.pipeIdMm * 0.5 - 12;
  const basketZVis = -cfg.basketDropM * 1000 * BASKET_VISUAL_SCALE;
  for (let i = 0; i < s.nodes.length; i++) {
    const n = s.nodes[i]!;
    if (n.z > 0) {
      const rxy = Math.hypot(n.x, n.y);
      if (rxy > rPipe) {
        const sc = rPipe / rxy;
        n.x *= sc;
        n.y *= sc;
      }
    }
    // Plane equation of swinging lid anchored at (hingeX, z = 0)
    const relX = n.x - cfg.hingeXMm;
    const relZ = n.z;
    const signedDist = relX * lidNx + relZ * lidNz;
    if (n.x < cfg.hingeXMm && n.z > -cfg.pipeIdMm * 1.1 && signedDist < n.radius) {
      const pen = n.radius - signedDist;
      if (pen > maxPenetration) maxPenetration = pen;
      contactCount++;
      // Soft textile pushes the lid downward (opening torque proportional to lever arm & laundry mass)
      const leverM = Math.max(0.05, (cfg.hingeXMm - n.x) * 0.001);
      const nodeMass = cfg.laundryMassKg / s.nodes.length;
      const pushN = nodeMass * (vReal * 1.65 + pen * 0.55);
      totalLidTorque += pushN * leverM;

      // Project node softly onto lid plane + slide outward along deflected tangent
      n.x += lidNx * pen * 0.72;
      n.z += lidNz * pen * 0.72;
      const slideT = -Math.sin(lidAngleRad) * 1.8;
      n.x += Math.cos(lidAngleRad) * slideT * 0.25;
      n.z -= Math.sin(lidAngleRad) * Math.abs(slideT) * 0.35;
    }

    // Laundry basket floor catch at visual scaled depth
    if (n.z < basketZVis) {
      n.z = basketZVis;
      n.pz = basketZVis + (n.z - n.pz) * 0.1;
      n.px = n.x - (n.x - n.px) * 0.3;
    }
  }

  // 4) Flap ODE integration (inertia causes realistic opening delay!)
  const zeta = 0.018 * 8.5; // scaled damping for smooth visual settling (PDF: Polymer zeta ~ 1.5–2.0 %)
  const netTorque = totalLidTorque - tClosing - zeta * s.flapOmegaRadS;
  const alpha = netTorque / jFlap;
  s.flapOmegaRadS += alpha * dt;
  const nextDeg = s.flapAngleDeg + (s.flapOmegaRadS * 180) / Math.PI * dt;

  // Enforce adjustable mechanical end-stop (0° .. maxOpenAngleDeg)
  let slam = 0;
  if (nextDeg >= cfg.maxOpenAngleDeg) {
    const hitSpeed = Math.max(0, s.flapOmegaRadS);
    s.flapAngleDeg = cfg.maxOpenAngleDeg;
    s.flapOmegaRadS = -hitSpeed * (cfg.bumperEnabled ? 0.12 : 0.34);
    slam = Math.min(1, hitSpeed / 4.2 + (contactCount > 0 ? 0.2 : 0));
  } else if (nextDeg <= 0) {
    s.flapAngleDeg = 0;
    s.flapOmegaRadS = Math.max(0, s.flapOmegaRadS * -0.1);
  } else {
    s.flapAngleDeg = nextDeg;
  }

  // Instantaneous impact & compression metrics
  s.compressionRatio = Math.min(1, maxPenetration / 22);
  s.impactFactor = contactCount > 0
    ? Math.min(1, (contactCount / 6) * (0.45 + 0.55 * s.compressionRatio) * (vReal / 8.1))
    : Math.max(0, s.impactFactor - dt * 2.8);
  s.slamFactor = Math.max(slam, s.slamFactor - dt * 2.4);

  // Determine landing trajectory check against basket placed basketDropM below outlet
  const traj = computeLandingOffsetMm(cfg);
  s.basketOffsetMm = traj.landingXMm;
  s.basketHit = Math.abs(traj.landingXMm) <= BASKET_HALF_WIDTH_MM;

  if (contactCount > 0 && s.flapAngleDeg < 18) {
    s.phaseLabel = `Phase 1: Kompression (${Math.round(s.compressionRatio * 100)} %) & Trägheitsverzögerung`;
  } else if (s.slamFactor > 0.25) {
    s.phaseLabel = `Phase 2: Endanschlag-Stoß bei ${cfg.maxOpenAngleDeg.toFixed(1)}°`;
  } else if (s.flapAngleDeg > 18) {
    s.phaseLabel = `Phase 3: Ablenkung Richtung Wäschekorb (${s.basketHit ? 'TREFFER' : 'DANEBEN'})`;
  } else {
    s.phaseLabel = 'Phase 4: Rückstellung (Gegengewicht)';
  }
}

export interface LandingCalc {
  readonly landingXMm: number;
  readonly exitAngleDeg: number;
  readonly points: readonly Vec3[];
}

/** Predict ballistic centerline trajectory from chute outlet -> deflected lid -> basket at basketDropM. */
export function computeLandingOffsetMm(cfg: LaundrySimConfig): LandingCalc {
  const dropVisZ = -cfg.basketDropM * 1000 * BASKET_VISUAL_SCALE;
  const openDeg = Math.max(20, Math.min(95, cfg.maxOpenAngleDeg));
  // Smaller end-stop angle deflects falling laundry further sideways (-X away from hinge)
  const deflectFactor = Math.max(0, (90 - openDeg) / 90);
  const vFallReal = Math.sqrt(2 * 9.80665 * Math.max(0.5, cfg.dropHeightM)) * cfg.frictionFactor;
  const vxReal = -vFallReal * Math.sin((90 - openDeg) * (Math.PI / 180)) * 0.55;
  const vzReal = Math.max(1.8, vFallReal * Math.cos((90 - openDeg) * (Math.PI / 180)));
  const tReal = (Math.sqrt(vzReal * vzReal + 2 * 9.80665 * cfg.basketDropM) - vzReal) / 9.80665;
  const landingXMm = Math.round(vxReal * tReal * 1000 * 0.28);

  const pts: Vec3[] = [];
  // Segment 1: vertical chute fall down to lid
  pts.push({ x: 0, y: 0, z: 260 }, { x: 0, y: 0, z: 0 });
  // Segment 2: parabolic deflected arc down to basket plane
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    const z = f * dropVisZ;
    const x = landingXMm * f * (0.75 + 0.25 * deflectFactor + 0.25 * (1 - deflectFactor));
    pts.push({ x, y: 0, z });
  }
  return { landingXMm, exitAngleDeg: openDeg, points: pts };
}

/** Build GL_LINES vertex buffer for dashed trajectory vectors, laundry fiber links & basket wireframe. */
export function buildSimOverlayLines(
  s: LaundrySimState,
  cfg: LaundrySimConfig,
): { positions: Float32Array; colors: Float32Array } {
  const pos: number[] = [];
  const col: number[] = [];
  const pushSeg = (a: Vec3, b: Vec3, r: number, g: number, bl: number): void => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    col.push(r, g, bl, r, g, bl);
  };

  // 1) Dashed trajectory vectors (every even segment)
  const traj = computeLandingOffsetMm(cfg);
  const hitOk = Math.abs(traj.landingXMm) <= BASKET_HALF_WIDTH_MM;
  for (let i = 0; i < traj.points.length - 1; i++) {
    const a = traj.points[i]!;
    const b = traj.points[i + 1]!;
    if (i === 0) {
      // Subdivide vertical chute vector into dashed segments
      for (let d = 0; d < 8; d++) {
        if (d % 2 === 1) continue;
        const f0 = d / 8;
        const f1 = (d + 0.65) / 8;
        pushSeg(
          { x: 0, y: 0, z: a.z + (b.z - a.z) * f0 },
          { x: 0, y: 0, z: a.z + (b.z - a.z) * f1 },
          0.35, 0.85, 1.0,
        );
      }
    } else if (i % 2 === 1) {
      pushSeg(a, b, hitOk ? 0.25 : 1.0, hitOk ? 0.92 : 0.35, hitOk ? 0.55 : 0.20);
    }
  }

  // 2) Flexible multi-node fiber laundry bundle (interconnected soft cloth strands)
  for (let i = 0; i < s.nodes.length - 1; i++) {
    const a = s.nodes[i]!;
    const b = s.nodes[i + 1]!;
    // Color shifts subtly orange under high fabric compression
    const cR = 0.88 + s.compressionRatio * 0.12;
    const cG = 0.90 - s.compressionRatio * 0.42;
    const cB = 0.96 - s.compressionRatio * 0.68;
    pushSeg(a, b, cR, cG, cB);
    // Cross-fiber diamond around each node to convey soft fabric volume
    const r = a.radius * (1 + s.compressionRatio * 0.35);
    pushSeg({ x: a.x - r, y: a.y, z: a.z }, { x: a.x + r, y: a.y, z: a.z }, cR, cG, cB);
    pushSeg({ x: a.x, y: a.y - r, z: a.z }, { x: a.x, y: a.y + r, z: a.z }, cR, cG, cB);
  }

  // 3) Wireframe Laundry Basket placed at exact scaled basketDropM below outlet
  const zTop = -cfg.basketDropM * 1000 * BASKET_VISUAL_SCALE + 95;
  const zBot = -cfg.basketDropM * 1000 * BASKET_VISUAL_SCALE;
  const hw = BASKET_HALF_WIDTH_MM;
  const hd = 175;
  const br = hitOk ? 0.22 : 0.95;
  const bg = hitOk ? 0.85 : 0.32;
  const bb = hitOk ? 0.55 : 0.22;
  const cornersTop: Vec3[] = [
    { x: -hw, y: -hd, z: zTop }, { x: hw, y: -hd, z: zTop },
    { x: hw, y: hd, z: zTop }, { x: -hw, y: hd, z: zTop },
  ];
  const cornersBot: Vec3[] = [
    { x: -hw * 0.86, y: -hd * 0.86, z: zBot }, { x: hw * 0.86, y: -hd * 0.86, z: zBot },
    { x: hw * 0.86, y: hd * 0.86, z: zBot }, { x: -hw * 0.86, y: hd * 0.86, z: zBot },
  ];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    pushSeg(cornersTop[i]!, cornersTop[j]!, br, bg, bb);
    pushSeg(cornersBot[i]!, cornersBot[j]!, br, bg, bb);
    pushSeg(cornersTop[i]!, cornersBot[i]!, br, bg, bb);
  }

  return { positions: new Float32Array(pos), colors: new Float32Array(col) };
}
