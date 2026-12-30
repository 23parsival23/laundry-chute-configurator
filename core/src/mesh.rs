//! Flat typed-array mesh representation and manifold/volume invariant helpers.

/// Indexed triangle mesh stored as flat buffers for zero-copy WebAssembly transfer.
#[derive(Debug, Clone)]
pub struct TriangleMesh {
    /// Flattened xyz positions: length = vertex_count * 3 (mm).
    pub positions: Vec<f32>,
    /// Flattened unit normals: length = vertex_count * 3.
    pub normals: Vec<f32>,
    /// Triangle indices: length = triangle_count * 3.
    pub indices: Vec<u32>,
}

impl TriangleMesh {
    pub fn new() -> Self {
        Self {
            positions: Vec::new(),
            normals: Vec::new(),
            indices: Vec::new(),
        }
    }

    pub fn triangle_count(&self) -> usize {
        self.indices.len() / 3
    }

    pub fn push_vertex(&mut self, p: [f32; 3], n: [f32; 3]) -> u32 {
        let idx = (self.positions.len() / 3) as u32;
        self.positions.extend_from_slice(&p);
        self.normals.extend_from_slice(&n);
        idx
    }

    pub fn push_tri(&mut self, a: u32, b: u32, c: u32) {
        self.indices.extend_from_slice(&[a, b, c]);
    }

    pub fn append_box(&mut self, center: [f32; 3], size: [f32; 3]) {
        self.append_box_rotated_z(center, size, 0.0);
    }

    /// Axis-aligned box rotated rigidly around world Z axis through its center.
    pub fn append_box_rotated_z(&mut self, center: [f32; 3], size: [f32; 3], angle_rad: f32) {
        let hx = size[0] * 0.5;
        let hy = size[1] * 0.5;
        let hz = size[2] * 0.5;
        let [cx, cy, cz] = center;
        let (sa, ca) = angle_rad.sin_cos();
        let rot_pt = |lx: f32, ly: f32, lz: f32| -> [f32; 3] {
            [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca, cz + lz]
        };
        let rot_n = |nx: f32, ny: f32, nz: f32| -> [f32; 3] {
            [nx * ca - ny * sa, nx * sa + ny * ca, nz]
        };
        let faces: [([f32; 3], [[f32; 3]; 4]); 6] = [
            (rot_n(0.0, 0.0, 1.0), [rot_pt(-hx, -hy, hz), rot_pt(hx, -hy, hz), rot_pt(hx, hy, hz), rot_pt(-hx, hy, hz)]),
            (rot_n(0.0, 0.0, -1.0), [rot_pt(-hx, hy, -hz), rot_pt(hx, hy, -hz), rot_pt(hx, -hy, -hz), rot_pt(-hx, -hy, -hz)]),
            (rot_n(1.0, 0.0, 0.0), [rot_pt(hx, -hy, -hz), rot_pt(hx, hy, -hz), rot_pt(hx, hy, hz), rot_pt(hx, -hy, hz)]),
            (rot_n(-1.0, 0.0, 0.0), [rot_pt(-hx, hy, -hz), rot_pt(-hx, -hy, -hz), rot_pt(-hx, -hy, hz), rot_pt(-hx, hy, hz)]),
            (rot_n(0.0, 1.0, 0.0), [rot_pt(hx, hy, -hz), rot_pt(-hx, hy, -hz), rot_pt(-hx, hy, hz), rot_pt(hx, hy, hz)]),
            (rot_n(0.0, -1.0, 0.0), [rot_pt(-hx, -hy, -hz), rot_pt(hx, -hy, -hz), rot_pt(hx, -hy, hz), rot_pt(-hx, -hy, hz)]),
        ];
        for (n, v) in faces {
            let i0 = self.push_vertex(v[0], n);
            let i1 = self.push_vertex(v[1], n);
            let i2 = self.push_vertex(v[2], n);
            let i3 = self.push_vertex(v[3], n);
            self.push_tri(i0, i1, i2);
            self.push_tri(i0, i2, i3);
        }
    }

    /// Extrudes a closed 2D profile in `(x, z)` smoothly across `[y_min, y_max]` (for staircase-free fairings).
    /// Profile must be CCW in `(x, z)` and star-shaped or convex-fan-triangulable around its first vertex (or centroid).
    pub fn append_extruded_xz_profile(&mut self, profile_xz: &[[f32; 2]], y_min: f32, y_max: f32) {
        let n = profile_xz.len();
        if n < 3 {
            return;
        }
        // Side walls along perimeter (smooth averaged normals on curved segments)
        for i in 0..n {
            let [x0, z0] = profile_xz[i];
            let [x1, z1] = profile_xz[(i + 1) % n];
            let dx = x1 - x0;
            let dz = z1 - z0;
            let len = (dx * dx + dz * dz).sqrt();
            if len < 1e-5 {
                continue;
            }
            // Outward normal for CCW profile in (x, z)
            let nx = dz / len;
            let nz = -dx / len;
            let v00 = self.push_vertex([x0, y_min, z0], [nx, 0.0, nz]);
            let v10 = self.push_vertex([x1, y_min, z1], [nx, 0.0, nz]);
            let v11 = self.push_vertex([x1, y_max, z1], [nx, 0.0, nz]);
            let v01 = self.push_vertex([x0, y_max, z0], [nx, 0.0, nz]);
            self.push_tri(v00, v11, v10);
            self.push_tri(v00, v01, v11);
        }
        // Flat +Y and -Y caps using ear-clipping / monotone strip from base x = profile_xz[0][0]
        // Use simple fan from vertex 0 ONLY if valid — for concave-right cheek anchored on left edge x_base,
        // fan from the bottom-left anchor vertex [profile_xz[0]] covers the entire concave cheek cleanly!
        let [ax, az] = profile_xz[0];
        let c_pos = self.push_vertex([ax, y_max, az], [0.0, 1.0, 0.0]);
        let c_neg = self.push_vertex([ax, y_min, az], [0.0, -1.0, 0.0]);
        for i in 1..(n - 1) {
            let [x1, z1] = profile_xz[i];
            let [x2, z2] = profile_xz[i + 1];
            let p1 = self.push_vertex([x1, y_max, z1], [0.0, 1.0, 0.0]);
            let p2 = self.push_vertex([x2, y_max, z2], [0.0, 1.0, 0.0]);
            self.push_tri(c_pos, p2, p1);

            let q1 = self.push_vertex([x1, y_min, z1], [0.0, -1.0, 0.0]);
            let q2 = self.push_vertex([x2, y_min, z2], [0.0, -1.0, 0.0]);
            self.push_tri(c_neg, q1, q2);
        }
    }

    /// Volumetric clamping ear rotated around Z by `angle_rad` with `bolt_count` circular through-holes
    /// along local Y, rounded outer top/bottom corners (no chopped corner triangles!), and size-matched
    /// anti-rotation hex nut collars on the `-Y` nut face (DfA one-handed assembly).
    #[allow(clippy::too_many_arguments)]
    pub fn append_clamp_ear_with_holes(
        &mut self,
        center: [f32; 3],
        ear_len: f32,
        ear_t: f32,
        ear_h: f32,
        angle_rad: f32,
        bolt_count: u8,
        hole_r: f32,
        hex_af_mm: f32,
        corner_radius_mm: f32,
        hex_pocket_neg_y: bool,
    ) {
        let count = (bolt_count.clamp(2, 5)) as usize;
        let seg_h = ear_h / (count as f32);
        let hx = ear_len * 0.5;
        let hy = ear_t * 0.5;
        let r = hole_r.min(hx * 0.58).min(seg_h * 0.38);
        let cr = corner_radius_mm.max(0.0).min(hx * 0.45).min(seg_h * 0.42);
        let [cx, cy, cz] = center;
        let (sa, ca) = angle_rad.sin_cos();
        let to_world = |lx: f32, ly: f32, lz: f32| -> [f32; 3] {
            [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca, cz + lz]
        };
        let n_world = |nx: f32, ny: f32, nz: f32| -> [f32; 3] {
            [nx * ca - ny * sa, nx * sa + ny * ca, nz]
        };
        let n_pos_y = n_world(0.0, 1.0, 0.0);
        let n_neg_y = n_world(0.0, -1.0, 0.0);

        let push_edge = |pts: &mut Vec<([f32; 2], bool)>, p0: [f32; 2], p1: [f32; 2], ext: bool, divs: usize| {
            for i in 0..divs {
                let t = (i as f32) / (divs as f32);
                pts.push(([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t], ext));
            }
        };
        let push_arc = |pts: &mut Vec<([f32; 2], bool)>, acx: f32, acz: f32, rad: f32, a_start: f32, a_end: f32, segs: usize| {
            for i in 0..segs {
                let t = (i as f32) / (segs as f32);
                let a = a_start + (a_end - a_start) * t;
                let (s, c) = a.sin_cos();
                pts.push(([acx + rad * c, acz + rad * s], true));
            }
        };

        for b in 0..count {
            let z0 = -ear_h * 0.5 + (b as f32) * seg_h;
            let z1 = z0 + seg_h;
            let z_center = 0.5 * (z0 + z1);
            let round_bot = b == 0 && cr > 0.2;
            let round_top = b == count - 1 && cr > 0.2;
            let r_bot = if round_bot { cr } else { 0.0 };
            let r_top = if round_top { cr } else { 0.0 };

            // Exact closed CCW outer loop of the bolt cell (corners explicitly included -> zero holes!)
            let mut outer: Vec<([f32; 2], bool)> = Vec::with_capacity(32);
            // Bottom edge (left -> right)
            push_edge(&mut outer, [-hx + r_bot, z0], [hx - r_bot, z0], b == 0, 5);
            if round_bot {
                push_arc(&mut outer, hx - r_bot, z0 + r_bot, r_bot, -core::f32::consts::FRAC_PI_2, 0.0, 4);
            }
            // Right exterior edge (bottom -> top)
            push_edge(&mut outer, [hx, z0 + r_bot], [hx, z1 - r_top], true, 5);
            if round_top {
                push_arc(&mut outer, hx - r_top, z1 - r_top, r_top, 0.0, core::f32::consts::FRAC_PI_2, 4);
            }
            // Top edge (right -> left)
            push_edge(&mut outer, [hx - r_top, z1], [-hx + r_top, z1], b == count - 1, 5);
            if round_top {
                push_arc(&mut outer, -hx + r_top, z1 - r_top, r_top, core::f32::consts::FRAC_PI_2, core::f32::consts::PI, 4);
            }
            // Left edge attaching to sleeve (top -> bottom)
            push_edge(&mut outer, [-hx, z1 - r_top], [-hx, z0 + r_bot], true, 5);
            if round_bot {
                push_arc(&mut outer, -hx + r_bot, z0 + r_bot, r_bot, core::f32::consts::PI, core::f32::consts::PI * 1.5, 4);
            }

            let m_len = outer.len();
            for s in 0..m_len {
                let (p0, ext0) = outer[s];
                let (p1, _ext1) = outer[(s + 1) % m_len];
                let a0 = (p0[1] - z_center).atan2(p0[0]);
                let a1 = (p1[1] - z_center).atan2(p1[0]);
                let (s0, c0) = a0.sin_cos();
                let (s1, c1) = a1.sin_cos();

                let ix0 = r * c0;
                let iz0 = z_center + r * s0;
                let ix1 = r * c1;
                let iz1 = z_center + r * s1;

                // +Y face quad from circular hole to exact cell perimeter
                let a = self.push_vertex(to_world(ix0, hy, iz0), n_pos_y);
                let b0 = self.push_vertex(to_world(p0[0], hy, p0[1]), n_pos_y);
                let c = self.push_vertex(to_world(p1[0], hy, p1[1]), n_pos_y);
                let d = self.push_vertex(to_world(ix1, hy, iz1), n_pos_y);
                self.push_tri(a, b0, c);
                self.push_tri(a, c, d);

                // -Y face quad from circular hole to exact cell perimeter
                let e = self.push_vertex(to_world(ix0, -hy, iz0), n_neg_y);
                let f = self.push_vertex(to_world(p0[0], -hy, p0[1]), n_neg_y);
                let g = self.push_vertex(to_world(p1[0], -hy, p1[1]), n_neg_y);
                let h = self.push_vertex(to_world(ix1, -hy, iz1), n_neg_y);
                self.push_tri(e, g, f);
                self.push_tri(e, h, g);

                // Inner cylindrical bore wall (inward normals)
                let bn0 = n_world(-c0, 0.0, -s0);
                let bn1 = n_world(-c1, 0.0, -s1);
                let w00 = self.push_vertex(to_world(ix0, -hy, iz0), bn0);
                let w10 = self.push_vertex(to_world(ix1, -hy, iz1), bn1);
                let w11 = self.push_vertex(to_world(ix1, hy, iz1), bn1);
                let w01 = self.push_vertex(to_world(ix0, hy, iz0), bn0);
                self.push_tri(w00, w10, w11);
                self.push_tri(w00, w11, w01);

                // Exterior perimeter wall (watertight rounded outer skin; zero internal seam faces!)
                if ext0 {
                    let ex = p1[0] - p0[0];
                    let ez = p1[1] - p0[1];
                    let elen = (ex * ex + ez * ez).sqrt().max(1e-5);
                    let no = n_world(ez / elen, 0.0, -ex / elen);
                    let o0 = self.push_vertex(to_world(p0[0], -hy, p0[1]), no);
                    let o1 = self.push_vertex(to_world(p1[0], -hy, p1[1]), no);
                    let o2 = self.push_vertex(to_world(p1[0], hy, p1[1]), no);
                    let o3 = self.push_vertex(to_world(p0[0], hy, p0[1]), no);
                    self.push_tri(o0, o1, o2);
                    self.push_tri(o0, o2, o3);
                }
            }

            // Size-matched anti-rotation hex nut collar on the -Y nut face (DfA one-handed assembly)
            if hex_pocket_neg_y {
                let r_af = hex_af_mm * 0.5;
                let r_hex_in = r_af / (core::f32::consts::FRAC_PI_6.cos());
                let hz = seg_h * 0.5;
                let r_hex_out = (r_hex_in + 2.4).min(hx - 0.8).min(hz - 0.8);
                if r_hex_out > r_hex_in + 0.6 {
                    let y_face = -hy;
                    let y_tip = -hy - (hex_af_mm * 0.48).clamp(3.6, 6.2);
                    for side_i in 0..6_u32 {
                        let a0 = (side_i as f32) * core::f32::consts::FRAC_PI_3;
                        let a1 = ((side_i + 1) as f32) * core::f32::consts::FRAC_PI_3;
                        let (s0, c0) = a0.sin_cos();
                        let (s1, c1) = a1.sin_cos();
                        let ix0 = r_hex_in * c0;
                        let iz0 = z_center + r_hex_in * s0;
                        let ix1 = r_hex_in * c1;
                        let iz1 = z_center + r_hex_in * s1;
                        let ox0 = r_hex_out * c0;
                        let oz0 = z_center + r_hex_out * s0;
                        let ox1 = r_hex_out * c1;
                        let oz1 = z_center + r_hex_out * s1;
                        // Front rim ring (-Y)
                        let f0 = self.push_vertex(to_world(ix0, y_tip, iz0), n_neg_y);
                        let f1 = self.push_vertex(to_world(ox0, y_tip, oz0), n_neg_y);
                        let f2 = self.push_vertex(to_world(ox1, y_tip, oz1), n_neg_y);
                        let f3 = self.push_vertex(to_world(ix1, y_tip, iz1), n_neg_y);
                        self.push_tri(f0, f2, f1);
                        self.push_tri(f0, f3, f2);
                        // Outer wall
                        let am = (a0 + a1) * 0.5;
                        let (sm, cm) = am.sin_cos();
                        let no = n_world(cm, 0.0, sm);
                        let o0 = self.push_vertex(to_world(ox0, y_face, oz0), no);
                        let o1 = self.push_vertex(to_world(ox1, y_face, oz1), no);
                        let o2 = self.push_vertex(to_world(ox1, y_tip, oz1), no);
                        let o3 = self.push_vertex(to_world(ox0, y_tip, oz0), no);
                        self.push_tri(o0, o1, o2);
                        self.push_tri(o0, o2, o3);
                        // Inner anti-rotation flat wall
                        let ni = n_world(-cm, 0.0, -sm);
                        let k0 = self.push_vertex(to_world(ix0, y_tip, iz0), ni);
                        let k1 = self.push_vertex(to_world(ix1, y_tip, iz1), ni);
                        let k2 = self.push_vertex(to_world(ix1, y_face, iz1), ni);
                        let k3 = self.push_vertex(to_world(ix0, y_face, iz0), ni);
                        self.push_tri(k0, k1, k2);
                        self.push_tri(k0, k2, k3);
                    }
                }
            }
        }
    }

    /// Closed cylinder whose axis is aligned with world Y (for hinge eye & shaft).
    pub fn append_cylinder_y(&mut self, center: [f32; 3], radius: f32, length: f32, segments: u32) {
        let segs = segments.max(12);
        let [cx, cy, cz] = center;
        let hy = length * 0.5;
        let tau = core::f32::consts::TAU;
        let c_pos = self.push_vertex([cx, cy + hy, cz], [0.0, 1.0, 0.0]);
        let c_neg = self.push_vertex([cx, cy - hy, cz], [0.0, -1.0, 0.0]);
        for s in 0..segs {
            let a0 = (s as f32) * tau / (segs as f32);
            let a1 = ((s + 1) as f32) * tau / (segs as f32);
            let (s0, c0) = a0.sin_cos();
            let (s1, c1) = a1.sin_cos();
            let n0 = [c0, 0.0, s0];
            let n1 = [c1, 0.0, s1];
            let p00 = [cx + radius * c0, cy - hy, cz + radius * s0];
            let p10 = [cx + radius * c1, cy - hy, cz + radius * s1];
            let p11 = [cx + radius * c1, cy + hy, cz + radius * s1];
            let p01 = [cx + radius * c0, cy + hy, cz + radius * s0];
            let v00 = self.push_vertex(p00, n0);
            let v10 = self.push_vertex(p10, n1);
            let v11 = self.push_vertex(p11, n1);
            let v01 = self.push_vertex(p01, n0);
            self.push_tri(v00, v11, v10);
            self.push_tri(v00, v01, v11);

            let cap_p0 = self.push_vertex(p01, [0.0, 1.0, 0.0]);
            let cap_p1 = self.push_vertex(p11, [0.0, 1.0, 0.0]);
            self.push_tri(c_pos, cap_p0, cap_p1);

            let cap_n0 = self.push_vertex(p00, [0.0, -1.0, 0.0]);
            let cap_n1 = self.push_vertex(p10, [0.0, -1.0, 0.0]);
            self.push_tri(c_neg, cap_n1, cap_n0);
        }
    }

    /// Revolved closed 2D profile `[(r, z)]` around world Z axis (deterministic).
    pub fn append_revolve_z(&mut self, profile: &[[f32; 2]], segments: u32) {
        self.append_revolve_z_arc(profile, segments, 0.0, core::f32::consts::TAU, false);
    }

    /// Revolved closed 2D profile `[(r, z)]` around world Z over an angular arc `[start_rad, start_rad + sweep_rad]`.
    /// When `cap_ends` is true, both slot end faces are capped so the slotted sleeve stays watertight.
    pub fn append_revolve_z_arc(
        &mut self,
        profile: &[[f32; 2]],
        segments: u32,
        start_rad: f32,
        sweep_rad: f32,
        cap_ends: bool,
    ) {
        let segs = segments.max(8);
        let n_pts = profile.len();
        if n_pts < 3 {
            return;
        }
        for i in 0..n_pts {
            let [r0, z0] = profile[i];
            let [r1, z1] = profile[(i + 1) % n_pts];
            let dr = r1 - r0;
            let dz = z1 - z0;
            let len = (dr * dr + dz * dz).sqrt();
            if len < 1e-5 {
                continue;
            }
            // Outward normal for CCW profile in (r, z)
            let nr = dz / len;
            let nz = -dr / len;
            for s in 0..segs {
                let a0 = start_rad + (s as f32) * sweep_rad / (segs as f32);
                let a1 = start_rad + ((s + 1) as f32) * sweep_rad / (segs as f32);
                let (s0, c0) = a0.sin_cos();
                let (s1, c1) = a1.sin_cos();
                let n0 = [nr * c0, nr * s0, nz];
                let n1 = [nr * c1, nr * s1, nz];
                let v00 = self.push_vertex([r0 * c0, r0 * s0, z0], n0);
                let v10 = self.push_vertex([r0 * c1, r0 * s1, z0], n1);
                let v11 = self.push_vertex([r1 * c1, r1 * s1, z1], n1);
                let v01 = self.push_vertex([r1 * c0, r1 * s0, z1], n0);
                self.push_tri(v00, v10, v11);
                self.push_tri(v00, v11, v01);
            }
        }
        if cap_ends && n_pts == 4 {
            // Cap both planar cut faces of a rectangular sleeve wall section
            let end_rad = start_rad + sweep_rad;
            for (ang, flip) in [(start_rad, true), (end_rad, false)] {
                let (s, c) = ang.sin_cos();
                let n = if flip { [s, -c, 0.0] } else { [-s, c, 0.0] };
                let p: [[f32; 3]; 4] = [
                    [profile[0][0] * c, profile[0][0] * s, profile[0][1]],
                    [profile[1][0] * c, profile[1][0] * s, profile[1][1]],
                    [profile[2][0] * c, profile[2][0] * s, profile[2][1]],
                    [profile[3][0] * c, profile[3][0] * s, profile[3][1]],
                ];
                let i0 = self.push_vertex(p[0], n);
                let i1 = self.push_vertex(p[1], n);
                let i2 = self.push_vertex(p[2], n);
                let i3 = self.push_vertex(p[3], n);
                if flip {
                    self.push_tri(i0, i2, i1);
                    self.push_tri(i0, i3, i2);
                } else {
                    self.push_tri(i0, i1, i2);
                    self.push_tri(i0, i2, i3);
                }
            }
        }
    }

    /// Transform every vertex and normal by a rigid rotation around world Y + translation.
    pub fn transform_rotate_y_then_translate(&mut self, angle_rad: f32, origin: [f32; 3]) {
        let (sa, ca) = angle_rad.sin_cos();
        for chunk in self.positions.as_chunks_mut::<3>().0 {
            let x = chunk[0];
            let z = chunk[2];
            chunk[0] = origin[0] + x * ca + z * sa;
            chunk[1] += origin[1];
            chunk[2] = origin[2] - x * sa + z * ca;
        }
        for chunk in self.normals.as_chunks_mut::<3>().0 {
            let nx = chunk[0];
            let nz = chunk[2];
            chunk[0] = nx * ca + nz * sa;
            chunk[2] = -nx * sa + nz * ca;
        }
    }

    /// Signed volume via divergence theorem (mm^3). Positive implies outward-oriented closed shell.
    pub fn signed_volume_mm3(&self) -> f64 {
        let mut vol = 0.0_f64;
        for tri in self.indices.as_chunks::<3>().0 {
            let a = self.vertex_f64(tri[0]);
            let b = self.vertex_f64(tri[1]);
            let c = self.vertex_f64(tri[2]);
            let cross = [
                b[1] * c[2] - b[2] * c[1],
                b[2] * c[0] - b[0] * c[2],
                b[0] * c[1] - b[1] * c[0],
            ];
            vol += (a[0] * cross[0] + a[1] * cross[1] + a[2] * cross[2]) / 6.0;
        }
        vol
    }

    pub fn bounding_box(&self) -> ([f32; 3], [f32; 3]) {
        let mut min = [f32::INFINITY; 3];
        let mut max = [f32::NEG_INFINITY; 3];
        for v in self.positions.as_chunks::<3>().0 {
            for k in 0..3 {
                min[k] = min[k].min(v[k]);
                max[k] = max[k].max(v[k]);
            }
        }
        (min, max)
    }

    fn vertex_f64(&self, idx: u32) -> [f64; 3] {
        let i = (idx as usize) * 3;
        [
            self.positions[i] as f64,
            self.positions[i + 1] as f64,
            self.positions[i + 2] as f64,
        ]
    }
}

impl Default for TriangleMesh {
    fn default() -> Self {
        Self::new()
    }
}
