/** Lightweight WebGL2 renderer with DPR resize, mouse-centered zoom, orbit/pan, XZ section cut & flap rotation. */

import type { PartBuffers } from '../types';
import { getNavPreset, type DragAction, type NavPresetId } from '../navigation/presets';

interface GpuPart {
  readonly index: number;
  readonly vao: WebGLVertexArrayObject;
  readonly count: number;
  readonly color: readonly [number, number, number, number];
}

export interface StressFieldParams {
  readonly enabled: boolean;
  readonly impactFactor: number;   // 0..1 instantaneous lid impact load (peaks at drop start 0..35°)
  readonly slamFactor: number;     // 0..1 instantaneous end-stop slam load (peaks at 85..92°)
  readonly lidPeakRatio: number;   // peak lid bending sigma / allowable
  readonly threadPeakRatio: number;// peak Tr neck bending sigma / allowable
  readonly clampPeakRatio: number; // peak clamp bolt/hole hoop sigma / allowable
  readonly sleeveOuterR: number;   // sleeve outer radius (mm)
  readonly clampAngleRad: number;  // clamp flange angle around Z (rad)
  readonly bumperZ: number;        // strike height Z on sleeve (mm)
}

export class WebGL2Viewport {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly lineProgram: WebGLProgram;
  private readonly lineVao: WebGLVertexArrayObject | null;
  private readonly linePosBuf: WebGLBuffer | null;
  private readonly lineColBuf: WebGLBuffer | null;
  private lineVertexCount = 0;
  private readonly parts: GpuPart[] = [];
  private readonly resizeObserver: ResizeObserver;
  private yaw = -0.72;
  private pitch = 0.34;
  private distance = 760;
  private target: [number, number, number] = [40, 0, 55];
  private clipEnabled = false;
  private clipY = 0;
  private openAngleDeg = 0;
  private pivotX = 163.7;
  private pivotZ = 0;
  private bgColor: [number, number, number] = [0.106, 0.122, 0.149]; // #1b1f26 SolidCraft Slate
  private navPresetId: NavPresetId = 'solidworks';
  private stressField: StressFieldParams = {
    enabled: false,
    impactFactor: 0,
    slamFactor: 0,
    lidPeakRatio: 0,
    threadPeakRatio: 0,
    clampPeakRatio: 0,
    sleeveOuterR: 163.7,
    clampAngleRad: Math.PI * 0.5,
    bumperZ: 120,
  };

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
    if (!gl) {
      throw new Error('WebGL2 is not supported in this browser/webview.');
    }
    this.gl = gl;
    this.program = createProgram(gl);
    this.lineProgram = createLineProgram(gl);
    this.lineVao = gl.createVertexArray();
    this.linePosBuf = gl.createBuffer();
    this.lineColBuf = gl.createBuffer();
    if (this.lineVao && this.linePosBuf && this.lineColBuf) {
      gl.bindVertexArray(this.lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    }
    gl.enable(gl.DEPTH_TEST);
    this.resizeObserver = new ResizeObserver(() => this.syncSizeAndRender());
    this.resizeObserver.observe(canvas);
    this.bindCameraEvents();
    this.syncSizeAndRender();
  }

  public dispose(): void {
    this.resizeObserver.disconnect();
  }

  public setParts(buffers: readonly PartBuffers[]): void {
    const gl = this.gl;
    for (const old of this.parts) {
      gl.deleteVertexArray(old.vao);
    }
    this.parts.length = 0;
    for (let i = 0; i < buffers.length; i++) {
      const p = buffers[i];
      if (!p || p.indices.length === 0) continue;
      const vao = gl.createVertexArray();
      if (!vao) continue;
      gl.bindVertexArray(vao);
      uploadBuffer(gl, gl.ARRAY_BUFFER, p.positions, 0, 3);
      uploadBuffer(gl, gl.ARRAY_BUFFER, p.normals, 1, 3);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      this.parts.push({
        index: i,
        vao,
        count: p.indices.length,
        color: [p.color[0] ?? 0.7, p.color[1] ?? 0.7, p.color[2] ?? 0.7, p.color[3] ?? 1.0],
      });
    }
    this.render();
  }

  public setPivot(pipeOdMm: number, sleeveWallMm: number, bulletOdMm = 62): void {
    const hingeOffset = Math.max(18.0, Math.min(26.5, bulletOdMm * 0.34 + 5.5));
    this.pivotX = pipeOdMm * 0.5 + 0.2 + sleeveWallMm + hingeOffset;
    this.pivotZ = 0;
  }

  public setOpenAngle(deg: number): void {
    this.openAngleDeg = deg;
    this.render();
  }

  public setSectionCut(enabled: boolean, yMm: number): void {
    this.clipEnabled = enabled;
    this.clipY = yMm;
    this.render();
  }

  public setViewPreset(preset: 'iso' | 'front' | 'side' | 'bottom' | 'reset'): void {
    this.target = [40, 0, 55];
    if (preset === 'front') {
      this.yaw = 0;
      this.pitch = 0.02;
      this.distance = 820;
    } else if (preset === 'side') {
      this.yaw = Math.PI * 0.5;
      this.pitch = 0.04;
      this.distance = 820;
    } else if (preset === 'bottom') {
      this.yaw = 0;
      this.pitch = -1.42;
      this.distance = 820;
    } else {
      this.yaw = -0.72;
      this.pitch = 0.34;
      this.distance = 760;
    }
    this.render();
  }

  public capturePng(): string {
    this.render();
    return this.canvas.toDataURL('image/png');
  }

  public syncSizeAndRender(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.render();
  }

  public setBackgroundColor(r: number, g: number, b: number): void {
    this.bgColor = [r, g, b];
    this.render();
  }

  public setNavPreset(id: NavPresetId): void {
    this.navPresetId = id;
  }

  public setStressField(params: StressFieldParams): void {
    this.stressField = params;
    this.render();
  }

  public setOverlayLines(positions: Float32Array, colors: Float32Array): void {
    const gl = this.gl;
    if (!this.linePosBuf || !this.lineColBuf || positions.length === 0) {
      this.lineVertexCount = 0;
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
    this.lineVertexCount = Math.floor(positions.length / 3);
  }

  public render(): void {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(this.bgColor[0], this.bgColor[1], this.bgColor[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective(0.66, aspect, 5, 6000);
    const eye: [number, number, number] = [
      this.target[0] + this.distance * Math.cos(this.pitch) * Math.sin(this.yaw),
      this.target[1] - this.distance * Math.cos(this.pitch) * Math.cos(this.yaw),
      this.target[2] + this.distance * Math.sin(this.pitch),
    ];
    const view = lookAt(eye, this.target, [0, 0, 1]);
    const vp = mulMat4(proj, view);

    const uVp = gl.getUniformLocation(this.program, 'uVP');
    const uModel = gl.getUniformLocation(this.program, 'uModel');
    const uColor = gl.getUniformLocation(this.program, 'uColor');
    const uClipEnabled = gl.getUniformLocation(this.program, 'uClipEnabled');
    const uClipY = gl.getUniformLocation(this.program, 'uClipY');
    const uStressOn = gl.getUniformLocation(this.program, 'uStressOn');
    const uPartId = gl.getUniformLocation(this.program, 'uPartId');
    const uPivotX = gl.getUniformLocation(this.program, 'uPivotX');
    const uSleeveR = gl.getUniformLocation(this.program, 'uSleeveR');
    const uClampAng = gl.getUniformLocation(this.program, 'uClampAng');
    const uBumperZ = gl.getUniformLocation(this.program, 'uBumperZ');
    const uImpact = gl.getUniformLocation(this.program, 'uImpact');
    const uSlam = gl.getUniformLocation(this.program, 'uSlam');
    const uLidPeak = gl.getUniformLocation(this.program, 'uLidPeak');
    const uThreadPeak = gl.getUniformLocation(this.program, 'uThreadPeak');
    const uClampPeak = gl.getUniformLocation(this.program, 'uClampPeak');

    if (uVp) gl.uniformMatrix4fv(uVp, false, vp);
    if (uClipEnabled) gl.uniform1i(uClipEnabled, this.clipEnabled ? 1 : 0);
    if (uClipY) gl.uniform1f(uClipY, this.clipY);
    if (uStressOn) gl.uniform1i(uStressOn, this.stressField.enabled ? 1 : 0);
    if (uPivotX) gl.uniform1f(uPivotX, this.pivotX);
    if (uSleeveR) gl.uniform1f(uSleeveR, this.stressField.sleeveOuterR);
    if (uClampAng) gl.uniform1f(uClampAng, this.stressField.clampAngleRad);
    if (uBumperZ) gl.uniform1f(uBumperZ, this.stressField.bumperZ);
    if (uImpact) gl.uniform1f(uImpact, this.stressField.impactFactor);
    if (uSlam) gl.uniform1f(uSlam, this.stressField.slamFactor);
    if (uLidPeak) gl.uniform1f(uLidPeak, this.stressField.lidPeakRatio);
    if (uThreadPeak) gl.uniform1f(uThreadPeak, this.stressField.threadPeakRatio);
    if (uClampPeak) gl.uniform1f(uClampPeak, this.stressField.clampPeakRatio);

    const identity = identityMat4();
    // Negative angle around world +Y swings the lid (-X) DOWN away from the sleeve
    // and swings the counterweight (+X) UP onto the upper Stop_Bumper_TPU.
    const rotRad = -(this.openAngleDeg * Math.PI) / 180;
    const flapModel = rotAroundYAtPivot(rotRad, this.pivotX, this.pivotZ);

    for (const part of this.parts) {
      // Parts 1..4 (lid monolith, bullet body, bullet lid, seal ring) swing around hinge axis.
      const moves = part.index >= 1 && part.index <= 4;
      if (uModel) gl.uniformMatrix4fv(uModel, false, moves ? flapModel : identity);
      if (uPartId) gl.uniform1i(uPartId, part.index);
      if (uColor) gl.uniform4f(uColor, part.color[0], part.color[1], part.color[2], part.color[3]);
      gl.bindVertexArray(part.vao);
      gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_INT, 0);
    }

    if (this.lineVertexCount > 0 && this.lineVao) {
      gl.useProgram(this.lineProgram);
      const uLineVp = gl.getUniformLocation(this.lineProgram, 'uVP');
      if (uLineVp) gl.uniformMatrix4fv(uLineVp, false, vp);
      gl.bindVertexArray(this.lineVao);
      gl.drawArrays(gl.LINES, 0, this.lineVertexCount);
      gl.bindVertexArray(null);
    }
  }

  private bindCameraEvents(): void {
    let mode: DragAction = 'none';
    let lastX = 0;
    let lastY = 0;

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => {
      const preset = getNavPreset(this.navPresetId);
      mode = preset.resolveDrag(e.button, e.shiftKey, e.ctrlKey || e.metaKey, e.altKey);
      lastX = e.clientX;
      lastY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });
    window.addEventListener('pointerup', () => { mode = 'none'; });
    window.addEventListener('pointermove', (e) => {
      if (mode === 'none') return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (mode === 'orbit') {
        this.yaw -= dx * 0.007;
        this.pitch = Math.max(-1.48, Math.min(1.48, this.pitch + dy * 0.007));
      } else if (mode === 'zoom') {
        this.distance = Math.max(160, Math.min(2600, this.distance * (1 + dy * 0.006)));
      } else {
        const panScale = this.distance * 0.0014;
        this.target[0] -= dx * panScale * Math.cos(this.yaw);
        this.target[1] -= dx * panScale * Math.sin(this.yaw);
        this.target[2] += dy * panScale;
      }
      this.render();
    });

    // Mouse-centered zoom along cursor ray
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ndcY = 1 - ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2;
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      const oldDist = this.distance;
      this.distance = Math.max(160, Math.min(2600, this.distance * factor));
      const shift = (oldDist - this.distance) * 0.30;
      this.target[0] += ndcX * shift * Math.cos(this.yaw);
      this.target[1] += ndcX * shift * Math.sin(this.yaw);
      this.target[2] += ndcY * shift;
      this.render();
    }, { passive: false });
  }
}

function uploadBuffer(gl: WebGL2RenderingContext, target: number, data: Float32Array, loc: number, size: number): void {
  const buf = gl.createBuffer();
  gl.bindBuffer(target, buf);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const vsSrc = `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aNormal;
    uniform mat4 uVP;
    uniform mat4 uModel;
    out vec3 vNormal;
    out vec3 vWorldPos;
    out vec3 vLocalPos;
    void main() {
      vLocalPos = aPos;
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = mat3(uModel) * aNormal;
      gl_Position = uVP * wp;
    }`;
  const fsSrc = `#version 300 es
    precision highp float;
    in vec3 vNormal;
    in vec3 vWorldPos;
    in vec3 vLocalPos;
    uniform vec4 uColor;
    uniform int uClipEnabled;
    uniform float uClipY;
    uniform int uStressOn;
    uniform int uPartId;
    uniform float uPivotX;
    uniform float uSleeveR;
    uniform float uClampAng;
    uniform float uBumperZ;
    uniform float uImpact;
    uniform float uSlam;
    uniform float uLidPeak;
    uniform float uThreadPeak;
    uniform float uClampPeak;
    out vec4 outColor;

    vec3 stressColor(float r) {
      if (r >= 1.0) return vec3(0.72, 0.04, 0.04); // Dunkelrot = VERSAGEN
      float t = clamp(r, 0.0, 1.0);
      if (t < 0.35) {
        float k = t / 0.35;
        return mix(vec3(0.08, 0.30, 0.85), vec3(0.12, 0.78, 0.77), k);
      }
      if (t < 0.70) {
        float k = (t - 0.35) / 0.35;
        return mix(vec3(0.12, 0.78, 0.77), vec3(0.95, 0.70, 0.12), k);
      }
      float k = (t - 0.70) / 0.30;
      return mix(vec3(0.95, 0.70, 0.12), vec3(0.87, 0.18, 0.07), k);
    }

    float evalLocalStress() {
      vec3 p = vLocalPos;
      if (uPartId == 0) {
        // Clamp_Sleeve: hinge clevis fairing root (+X, z near 0..55), clamp bolt zone, bumper cradle
        float dHinge = length(vec3(p.x - uPivotX, p.y * 0.85, p.z));
        float hingeRoot = exp(-pow(dHinge / 42.0, 2.0)) * (0.28 + 0.72 * uSlam) * max(uThreadPeak * 0.72, 0.25);
        float cX = uSleeveR * cos(uClampAng);
        float cY = uSleeveR * sin(uClampAng);
        float dClamp = length(p.xy - vec2(cX, cY));
        float clampHot = exp(-pow(dClamp / 36.0, 2.0)) * uClampPeak * (0.75 + 0.25 * max(uImpact, uSlam));
        float dBump = length(vec3(p.x - (uSleeveR + 12.0), p.y, p.z - uBumperZ));
        float bumpHot = exp(-pow(dBump / 28.0, 2.0)) * uSlam * 0.78;
        float base = 0.04;
        return max(max(base, hingeRoot), max(clampHot, bumpHot));
      }
      if (uPartId == 1) {
        // Lid_Hinge_Monolith: central impact zone + hinge spine/eye root fillet
        float rCenter = length(p.xy);
        float centerBend = exp(-pow(rCenter / (uSleeveR * 0.56), 2.0)) * (0.14 + 0.86 * uImpact) * uLidPeak;
        float dSpine = length(vec3(p.x - uPivotX, p.y * 0.75, p.z));
        float spineHot = exp(-pow(dSpine / 52.0, 2.0)) * (0.22 + 0.78 * max(uImpact, uSlam)) * max(uLidPeak * 0.92, uThreadPeak * 0.80);
        return max(0.06, max(centerBend, spineHot));
      }
      if (uPartId == 2) {
        // Seal_Ring_TPU: localized contact compression when lid is closed / struck
        return 0.08 + 0.55 * uImpact;
      }
      if (uPartId == 3) {
        // CW_Bullet_Body: sharp Tr-thread neck notch hotspot decaying cleanly along barrel
        float dPivot = length(vec3(p.x - uPivotX, p.y, p.z));
        float neckDecay = exp(-pow(max(0.0, dPivot - 16.0) / 46.0, 1.35));
        float dyn = 0.14 + 0.86 * uSlam;
        return max(0.05, neckDecay * dyn * uThreadPeak);
      }
      if (uPartId == 4) {
        // CW_Bullet_Lid: low inertial stress at free rear end
        return 0.04 + 0.12 * uSlam;
      }
      // Stop_Bumper_TPU: localized compression at contact face during end-stop slam
      float strikeFace = smoothstep(uSleeveR + 12.0, uSleeveR + 28.0, p.x);
      return 0.05 + 0.88 * uSlam * strikeFace;
    }

    void main() {
      if (uClipEnabled == 1 && vWorldPos.y < uClipY) {
        discard;
      }
      vec3 n = normalize(vNormal);
      if (!gl_FrontFacing) {
        n = -n;
      }
      float key = max(dot(n, normalize(vec3(0.58, -0.64, 0.76))), 0.0);
      float fill = max(dot(n, normalize(vec3(-0.62, 0.42, 0.25))), 0.0) * 0.38;
      float rim = max(dot(n, normalize(vec3(0.1, 0.85, 0.5))), 0.0) * 0.22;
      float lit = 0.26 + key * 0.66 + fill + rim;
      vec3 baseRgb = uStressOn == 1 ? stressColor(evalLocalStress()) : uColor.rgb;
      outColor = vec4(baseRgb * lit, uColor.a);
    }`;
  const prog = gl.createProgram();
  if (!prog) throw new Error('Shader program could not be created.');
  for (const [type, src] of [[gl.VERTEX_SHADER, vsSrc], [gl.FRAGMENT_SHADER, fsSrc]] as const) {
    const sh = gl.createShader(type);
    if (!sh) throw new Error('Shader could not be created.');
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  return prog;
}

function createLineProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const vsSrc = `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aColor;
    uniform mat4 uVP;
    out vec3 vColor;
    void main() {
      vColor = aColor;
      gl_Position = uVP * vec4(aPos, 1.0);
    }`;
  const fsSrc = `#version 300 es
    precision highp float;
    in vec3 vColor;
    out vec4 outColor;
    void main() {
      outColor = vec4(vColor, 1.0);
    }`;
  const prog = gl.createProgram();
  if (!prog) throw new Error('Line shader program could not be created.');
  for (const [type, src] of [[gl.VERTEX_SHADER, vsSrc], [gl.FRAGMENT_SHADER, fsSrc]] as const) {
    const sh = gl.createShader(type);
    if (!sh) throw new Error('Line shader could not be created.');
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  return prog;
}

function identityMat4(): Float32Array {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function rotAroundYAtPivot(angleRad: number, px: number, pz: number): Float32Array {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const tx = px - (c * px + s * pz);
  const tz = pz - (-s * px + c * pz);
  return new Float32Array([
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    tx, 0, tz, 1,
  ]);
}

function perspective(fovy: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovy * 0.5);
  const nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

function lookAt(eye: [number, number, number], target: [number, number, number], up: [number, number, number]): Float32Array {
  const zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  const zl = Math.hypot(zx, zy, zz) || 1;
  const z0 = zx / zl, z1 = zy / zl, z2 = zz / zl;
  const xx = up[1] * z2 - up[2] * z1, xy = up[2] * z0 - up[0] * z2, xz = up[0] * z1 - up[1] * z0;
  const xl = Math.hypot(xx, xy, xz) || 1;
  const x0 = xx / xl, x1 = xy / xl, x2 = xz / xl;
  const y0 = z1 * x2 - z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1 - z1 * x0;
  return new Float32Array([
    x0, y0, z0, 0, x1, y1, z1, 0, x2, y2, z2, 0,
    -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2]),
    -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2]),
    -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]), 1,
  ]);
}

function mulMat4(a: Float32Array, b: Float32Array): Float32Array {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      o[c * 4 + r] =
        (a[r] ?? 0) * (b[c * 4] ?? 0) +
        (a[4 + r] ?? 0) * (b[c * 4 + 1] ?? 0) +
        (a[8 + r] ?? 0) * (b[c * 4 + 2] ?? 0) +
        (a[12 + r] ?? 0) * (b[c * 4 + 3] ?? 0);
    }
  }
  return o;
}
