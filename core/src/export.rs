//! Deterministic binary STL and uncompressed ZIP 3MF exporter with slicer metadata.

use crate::geometry::AssemblyMesh;
use crate::mesh::TriangleMesh;

#[derive(Debug, Clone)]
pub struct SlicerProfile {
    pub wall_loops: u8,
    pub infill_percent: u8,
    pub layer_height_mm: f32,
    pub material: &'static str,
    pub xy_hole_compensation_mm: f32,
}

impl Default for SlicerProfile {
    fn default() -> Self {
        Self {
            wall_loops: 5,
            infill_percent: 30,
            layer_height_mm: 0.16,
            material: "PETG",
            xy_hole_compensation_mm: 0.20,
        }
    }
}

/// Export a single triangle mesh as little-endian binary STL (units: mm).
pub fn export_binary_stl(mesh: &TriangleMesh, header_label: &str) -> Vec<u8> {
    let tri_count = mesh.triangle_count() as u32;
    let mut buf = Vec::with_capacity(84 + (tri_count as usize) * 50);

    let mut header = [b' '; 80];
    let bytes = header_label.as_bytes();
    let n = bytes.len().min(80);
    header[..n].copy_from_slice(&bytes[..n]);
    buf.extend_from_slice(&header);
    buf.extend_from_slice(&tri_count.to_le_bytes());

    for tri in mesh.indices.as_chunks::<3>().0 {
        let p0 = read_vec3(&mesh.positions, tri[0]);
        let p1 = read_vec3(&mesh.positions, tri[1]);
        let p2 = read_vec3(&mesh.positions, tri[2]);
        let normal = face_normal(p0, p1, p2);
        for c in normal {
            buf.extend_from_slice(&c.to_le_bytes());
        }
        for p in [p0, p1, p2] {
            for c in p {
                buf.extend_from_slice(&c.to_le_bytes());
            }
        }
        buf.extend_from_slice(&0u16.to_le_bytes());
    }
    buf
}

/// Export the full assembly as an uncompressed 3MF ZIP archive with unit=mm and slicer notes.
pub fn export_3mf_package(assembly: &AssemblyMesh, profile: &SlicerProfile) -> Vec<u8> {
    let mut model_xml = String::from(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
         <model unit=\"millimeter\" xmlns=\"http://schemas.microsoft.com/3dmanufacturing/core/2015/02\">\n\
         <metadata name=\"Title\">Laundry Chute Flap V5</metadata>\n\
         <metadata name=\"Material\">",
    );
    model_xml.push_str(profile.material);
    model_xml.push_str("</metadata>\n<metadata name=\"SlicerHint\">");
    model_xml.push_str(&format!(
        "walls={};infill={};layer_mm={:.2};xy_hole_comp_mm={:.2}",
        profile.wall_loops, profile.infill_percent, profile.layer_height_mm, profile.xy_hole_compensation_mm
    ));
    model_xml.push_str("</metadata>\n<resources>\n");

    let mut build_items = String::new();
    for (idx, part) in assembly.parts.iter().enumerate() {
        let obj_id = idx + 1;
        model_xml.push_str(&format!(
            "<object id=\"{}\" name=\"{}\" type=\"model\"><mesh><vertices>\n",
            obj_id,
            part.id.name()
        ));
        for v in part.mesh.positions.as_chunks::<3>().0 {
            model_xml.push_str(&format!("<vertex x=\"{:.4}\" y=\"{:.4}\" z=\"{:.4}\"/>\n", v[0], v[1], v[2]));
        }
        model_xml.push_str("</vertices><triangles>\n");
        for t in part.mesh.indices.as_chunks::<3>().0 {
            model_xml.push_str(&format!("<triangle v1=\"{}\" v2=\"{}\" v3=\"{}\"/>\n", t[0], t[1], t[2]));
        }
        model_xml.push_str("</triangles></mesh></object>\n");
        build_items.push_str(&format!("<item objectid=\"{}\"/>\n", obj_id));
    }
    model_xml.push_str("</resources>\n<build>\n");
    model_xml.push_str(&build_items);
    model_xml.push_str("</build>\n</model>\n");

    let content_types = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\
        <Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">\
        <Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>\
        <Default Extension=\"model\" ContentType=\"application/vnd.ms-package.3dmanufacturing-3dmodel+xml\"/>\
        </Types>";
    let rels = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\
        <Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">\
        <Relationship Target=\"/3D/3dmodel.model\" Id=\"rel0\" \
        Type=\"http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel\"/>\
        </Relationships>";

    let slicer_cfg = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\
        <config>\
        <object id=\"1\"><metadata key=\"name\" value=\"Clamp_Sleeve\"/><metadata key=\"wall_loops\" value=\"6\"/><metadata key=\"modifier_zone\" value=\"M6_clamp_flange_and_hinge\"/></object>\
        <object id=\"2\"><metadata key=\"name\" value=\"Lid_Hinge_Monolith\"/><metadata key=\"wall_loops\" value=\"6\"/><metadata key=\"sparse_infill_density\" value=\"100%\"/><metadata key=\"modifier_zone\" value=\"Tr_stud_and_608_eye\"/></object>\
        <object id=\"3\"><metadata key=\"name\" value=\"Seal_Ring_TPU\"/><metadata key=\"sparse_infill_density\" value=\"100%\"/></object>\
        <object id=\"4\"><metadata key=\"name\" value=\"CW_Bullet_Body\"/><metadata key=\"wall_loops\" value=\"5\"/><metadata key=\"xy_hole_compensation\" value=\"0.20mm\"/></object>\
        <object id=\"5\"><metadata key=\"name\" value=\"CW_Bullet_Lid\"/><metadata key=\"wall_loops\" value=\"4\"/></object>\
        <object id=\"6\"><metadata key=\"name\" value=\"Stop_Bumper_TPU\"/><metadata key=\"sparse_infill_pattern\" value=\"gyroid\"/><metadata key=\"sparse_infill_density\" value=\"20%\"/></object>\
        </config>";

    let files: [(&str, &[u8]); 4] = [
        ("[Content_Types].xml", content_types.as_bytes()),
        ("_rels/.rels", rels.as_bytes()),
        ("3D/3dmodel.model", model_xml.as_bytes()),
        ("Metadata/model_settings.config", slicer_cfg.as_bytes()),
    ];
    build_stored_zip(&files)
}

fn read_vec3(positions: &[f32], idx: u32) -> [f32; 3] {
    let i = (idx as usize) * 3;
    [positions[i], positions[i + 1], positions[i + 2]]
}

fn face_normal(a: [f32; 3], b: [f32; 3], c: [f32; 3]) -> [f32; 3] {
    let ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [
        ab[1] * ac[2] - ab[2] * ac[1],
        ab[2] * ac[0] - ab[0] * ac[2],
        ab[0] * ac[1] - ab[1] * ac[0],
    ];
    let len = (n[0] * n[0] + n[1] * n[1] + n[2] * n[2]).sqrt();
    if len > 1e-8 {
        [n[0] / len, n[1] / len, n[2] / len]
    } else {
        [0.0, 0.0, 1.0]
    }
}

fn crc32(data: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;
    for &byte in data {
        crc ^= byte as u32;
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xEDB8_8320 & mask);
        }
    }
    !crc
}

fn build_stored_zip(entries: &[(&str, &[u8])]) -> Vec<u8> {
    let mut out = Vec::new();
    let mut cd = Vec::new();
    for &(name, data) in entries {
        let offset = out.len() as u32;
        let name_b = name.as_bytes();
        let crc = crc32(data);
        let len = data.len() as u32;

        // Local file header
        out.extend_from_slice(&0x0403_4b50u32.to_le_bytes());
        out.extend_from_slice(&20u16.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes()); // store
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(&crc.to_le_bytes());
        out.extend_from_slice(&len.to_le_bytes());
        out.extend_from_slice(&len.to_le_bytes());
        out.extend_from_slice(&(name_b.len() as u16).to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(name_b);
        out.extend_from_slice(data);

        // Central directory header
        cd.extend_from_slice(&0x0201_4b50u32.to_le_bytes());
        cd.extend_from_slice(&20u16.to_le_bytes());
        cd.extend_from_slice(&20u16.to_le_bytes());
        cd.extend_from_slice(&0u16.to_le_bytes());
        cd.extend_from_slice(&0u16.to_le_bytes());
        cd.extend_from_slice(&0u16.to_le_bytes());
        cd.extend_from_slice(&0u16.to_le_bytes());
        cd.extend_from_slice(&crc.to_le_bytes());
        cd.extend_from_slice(&len.to_le_bytes());
        cd.extend_from_slice(&len.to_le_bytes());
        cd.extend_from_slice(&(name_b.len() as u16).to_le_bytes());
        cd.extend_from_slice(&0u16.to_le_bytes());
        cd.extend_from_slice(&0u16.to_le_bytes());
        cd.extend_from_slice(&0u16.to_le_bytes());
        cd.extend_from_slice(&0u16.to_le_bytes());
        cd.extend_from_slice(&0u32.to_le_bytes());
        cd.extend_from_slice(&offset.to_le_bytes());
        cd.extend_from_slice(name_b);
    }

    let cd_offset = out.len() as u32;
    let cd_len = cd.len() as u32;
    out.extend_from_slice(&cd);
    out.extend_from_slice(&0x0605_4b50u32.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out.extend_from_slice(&(entries.len() as u16).to_le_bytes());
    out.extend_from_slice(&(entries.len() as u16).to_le_bytes());
    out.extend_from_slice(&cd_len.to_le_bytes());
    out.extend_from_slice(&cd_offset.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out
}
