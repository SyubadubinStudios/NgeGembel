"""Build the realistic rigged Indonesian kampung character (warga.glb) with PBR textures and interchangeable outfits/accessories."""
import bpy
import bmesh
import math
import tempfile
from math import sin, cos, pi, exp, atan2
from pathlib import Path
import numpy as np


def make_pbr_images():
    """Generate crisp tileable PBR normal and ORM (AO/Roughness/Metallic) maps via NumPy."""
    imgs = {}
    tmp_dir = Path(tempfile.mkdtemp(prefix="ngegembel_pbr_"))

    def create_img(name, arr_rgba, non_color=True):
        if name in bpy.data.images and bpy.data.images[name].users == 0:
            bpy.data.images.remove(bpy.data.images[name])
        h, w, _ = arr_rgba.shape
        raw = bpy.data.images.new(name + "_tmp", width=w, height=h, alpha=False)
        raw.pixels.foreach_set(np.clip(arr_rgba, 0.0, 1.0).astype(np.float32).ravel())
        raw.update()
        png_path = tmp_dir / f"{name}.png"
        raw.filepath_raw = str(png_path)
        raw.file_format = "PNG"
        raw.save()
        bpy.data.images.remove(raw)

        img = bpy.data.images.load(str(png_path))
        img.name = name
        if non_color:
            img.colorspace_settings.name = "Non-Color"
        img.pack()
        png_path.unlink(missing_ok=True)
        imgs[name] = img
        return img

    def height_to_normal(height, strength=1.2):
        # Periodic central differences for seamless tileable normal maps
        gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5
        gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5
        nx = -gx * strength
        ny = -gy * strength
        nz = np.ones_like(height)
        norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
        rgba = np.ones((height.shape[0], height.shape[1], 4), dtype=np.float32)
        rgba[..., 0] = (nx / norm) * 0.5 + 0.5
        rgba[..., 1] = (ny / norm) * 0.5 + 0.5
        rgba[..., 2] = (nz / norm) * 0.5 + 0.5
        return rgba

    def make_orm(rough, metallic=0.0, ao=None):
        """glTF standard ORM: R=AO, G=Roughness, B=Metallic."""
        rgba = np.ones((rough.shape[0], rough.shape[1], 4), dtype=np.float32)
        rgba[..., 0] = 1.0 if ao is None else ao
        rgba[..., 1] = np.clip(rough, 0.04, 1.0)
        rgba[..., 2] = metallic
        return rgba

    rng = np.random.default_rng(42)
    N = 256
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N

    # 1. Cotton fabric weave
    u = x * 2.0 * pi * 42.0
    v = y * 2.0 * pi * 42.0
    warp = np.sin(u) * (0.5 + 0.5 * np.cos(v))
    weft = np.sin(v) * (0.5 + 0.5 * np.cos(u))
    cotton_h = 0.5 + 0.22 * (warp + weft) + 0.05 * rng.normal(0, 1, (N, N))
    create_img("CottonNor", height_to_normal(cotton_h, 1.4), non_color=True)
    cotton_r = np.clip(0.86 + 0.06 * (warp - weft) + 0.02 * rng.normal(0, 1, (N, N)), 0.76, 0.96)
    create_img("CottonORM", make_orm(cotton_r, 0.0), non_color=True)

    # 2. Denim diagonal twill
    diag = (x * 40.0 + y * 40.0) * 2.0 * pi
    cross = (x * 40.0 - y * 20.0) * 2.0 * pi
    slub = np.sin(y * 2.0 * pi * 7.0) * 0.10 + np.sin(x * 2.0 * pi * 5.0) * 0.06
    denim_h = 0.5 + 0.26 * np.sin(diag) + 0.10 * np.cos(cross) + slub + 0.04 * rng.normal(0, 1, (N, N))
    create_img("DenimNor", height_to_normal(denim_h, 1.8), non_color=True)
    denim_r = np.clip(0.80 + 0.08 * np.sin(diag) + 0.05 * slub, 0.70, 0.94)
    create_img("DenimORM", make_orm(denim_r, 0.0), non_color=True)

    # 3. Skin micro-pores
    skin_h = np.zeros((N, N), dtype=np.float32)
    for freq, amp in [(12, 0.25), (27, 0.18), (55, 0.12)]:
        phx = rng.uniform(0, 2 * pi)
        phy = rng.uniform(0, 2 * pi)
        skin_h += amp * np.sin(x * 2 * pi * freq + phx) * np.cos(y * 2 * pi * freq + phy)
    skin_h += 0.06 * rng.normal(0, 1, (N, N))
    create_img("SkinNor", height_to_normal(skin_h, 0.55), non_color=True)
    skin_r = np.clip(0.58 + 0.05 * skin_h, 0.50, 0.68)
    create_img("SkinORM", make_orm(skin_r, 0.0), non_color=True)

    # 4. Leather / pebbled grain
    cell_x = np.sin(x * 2 * pi * 24.0 + 0.5 * np.sin(y * 2 * pi * 12.0))
    cell_y = np.cos(y * 2 * pi * 24.0 + 0.5 * np.cos(x * 2 * pi * 12.0))
    leather_h = 0.5 + 0.26 * (cell_x * cell_y) + 0.06 * rng.normal(0, 1, (N, N))
    create_img("LeatherNor", height_to_normal(leather_h, 1.8), non_color=True)
    leather_r = np.clip(0.48 + 0.10 * (cell_x * cell_y), 0.36, 0.64)
    create_img("LeatherORM", make_orm(leather_r, 0.0), non_color=True)

    # 5. Hair strand micro-grooves
    strand = np.sin(x * 2 * pi * 64.0 + 1.4 * np.sin(y * 2 * pi * 3.0))
    strand2 = np.sin(x * 2 * pi * 128.0 + 0.7 * np.cos(y * 2 * pi * 5.0))
    hair_h = 0.5 + 0.28 * strand + 0.12 * strand2
    create_img("HairNor", height_to_normal(hair_h, 1.9), non_color=True)
    hair_r = np.clip(0.46 + 0.10 * strand, 0.34, 0.60)
    create_img("HairORM", make_orm(hair_r, 0.0), non_color=True)

    try:
        tmp_dir.rmdir()
    except OSError:
        pass
    return imgs


def srgb_to_linear(hex_col):
    r = ((hex_col >> 16) & 255) / 255.0
    g = ((hex_col >> 8) & 255) / 255.0
    b = (hex_col & 255) / 255.0
    return (r ** 2.2, g ** 2.2, b ** 2.2, 1.0)


def make_material(name, hex_col, roughness=0.78, metallic=0.0, imgs=None, tex_key=None, normal_str=0.35, uv_scale=4.0, clearcoat=0.0):
    if name in bpy.data.materials and bpy.data.materials[name].users == 0:
        bpy.data.materials.remove(bpy.data.materials[name])
    mat = bpy.data.materials.new(name)
    mat.name = name
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = 0.08

    if imgs and tex_key:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

        orm_key = tex_key + "ORM"
        if orm_key in imgs:
            tr = nt.nodes.new("ShaderNodeTexImage")
            tr.image = imgs[orm_key]
            sep = nt.nodes.new("ShaderNodeSeparateColor")
            nt.links.new(mp.outputs["Vector"], tr.inputs["Vector"])
            nt.links.new(tr.outputs["Color"], sep.inputs["Color"])
            nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
            nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

        n_key = tex_key + "Nor"
        if n_key in imgs:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = imgs[n_key]
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = normal_str
            nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
            nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


class MeshBuilder:
    """Clean quad-based anatomical mesh builder with UV generation and blended bone weights."""

    def __init__(self, name, materials):
        self.name = name
        self.materials = materials
        self.mat_idx = {m.name.split(".")[0]: i for i, m in enumerate(materials)}
        self.verts = []
        self.uvs_v = []
        self.faces = []
        self.face_mats = []
        self.weights = {}

    def _add_weight(self, v_idx, bone_weights):
        if isinstance(bone_weights, str):
            self.weights.setdefault(bone_weights, {})[v_idx] = 1.0
        else:
            for b, w in bone_weights.items():
                if w > 0.001:
                    self.weights.setdefault(b, {})[v_idx] = w

    def loft(self, mat_name, rings, n=28, close_caps=True, uv_v_scale=1.0, uv_u_scale=1.0, cap_scale=0.0):
        mi = self.mat_idx[mat_name]
        first = len(self.verts)
        m_rings = len(rings)
        for ri, ring in enumerate(rings):
            z, cx, cy, rx, ry, deform, bw = ring
            v_coord = (ri / max(1, m_rings - 1)) * uv_v_scale
            for j in range(n):
                a = 2.0 * pi * j / n
                ca, sa = cos(a), sin(a)
                px = cx + rx * ca
                py = cy + ry * sa
                pz = z
                if deform is not None:
                    dx, dy, dz = deform(a, ri / max(1, m_rings - 1))
                    px += dx
                    py += dy
                    pz += dz
                vi = len(self.verts)
                self.verts.append((px, py, pz))
                self.uvs_v.append(((j / n) * uv_u_scale, v_coord))
                self._add_weight(vi, bw)

        for ri in range(m_rings - 1):
            r0 = first + ri * n
            r1 = first + (ri + 1) * n
            for j in range(n):
                jn = (j + 1) % n
                self.faces.append((r0 + j, r0 + jn, r1 + jn, r1 + j))
                self.face_mats.append(mi)

        if close_caps and m_rings >= 2:
            z0, cx0, cy0, rx0, ry0, _, bw0 = rings[0]
            cb = len(self.verts)
            self.verts.append((cx0, cy0, z0 - cap_scale))
            self.uvs_v.append((0.5, 0.0))
            self._add_weight(cb, bw0)
            for j in range(n):
                jn = (j + 1) % n
                self.faces.append((cb, first + jn, first + j))
                self.face_mats.append(mi)

            z1, cx1, cy1, rx1, ry1, _, bw1 = rings[-1]
            ct = len(self.verts)
            self.verts.append((cx1, cy1, z1 + cap_scale))
            self.uvs_v.append((0.5, uv_v_scale))
            self._add_weight(ct, bw1)
            last = first + (m_rings - 1) * n
            for j in range(n):
                jn = (j + 1) % n
                self.faces.append((ct, last + j, last + jn))
                self.face_mats.append(mi)

    def sphere(self, mat_name, bw, cx, cy, cz, rx, ry, rz, segs=18, rings_n=10, rot_x=0.0, rot_y=0.0, rot_z=0.0):
        mi = self.mat_idx[mat_name]
        crx, srx = cos(rot_x), sin(rot_x)
        cry, sry = cos(rot_y), sin(rot_y)
        crz, srz = cos(rot_z), sin(rot_z)

        def xform(x, y, z):
            y, z = y * crx - z * srx, y * srx + z * crx
            x, z = x * cry + z * sry, -x * sry + z * cry
            x, y = x * crz - y * srz, x * srz + y * crz
            return cx + x, cy + y, cz + z

        first = len(self.verts)
        for ri in range(rings_n + 1):
            phi = -pi * 0.5 + pi * (ri / rings_n)
            cp, sp = cos(phi), sin(phi)
            for j in range(segs):
                th = 2.0 * pi * j / segs
                px, py, pz = xform(rx * cp * cos(th), ry * cp * sin(th), rz * sp)
                vi = len(self.verts)
                self.verts.append((px, py, pz))
                self.uvs_v.append((j / segs, ri / rings_n))
                self._add_weight(vi, bw)

        for ri in range(rings_n):
            r0 = first + ri * segs
            r1 = first + (ri + 1) * segs
            for j in range(segs):
                jn = (j + 1) % segs
                self.faces.append((r0 + j, r0 + jn, r1 + jn, r1 + j))
                self.face_mats.append(mi)

    def box_bevel(self, mat_name, bw, cx, cy, cz, sx, sy, sz, rot_x=0.0, rot_y=0.0, rot_z=0.0, round_p=0.35, segs=18):
        crx, srx = cos(rot_x), sin(rot_x)
        cry, sry = cos(rot_y), sin(rot_y)
        crz, srz = cos(rot_z), sin(rot_z)

        def sgn_pow(val, p):
            return math.copysign(abs(val) ** p, val)

        def xform(x, y, z):
            y, z = y * crx - z * srx, y * srx + z * crx
            x, z = x * cry + z * sry, -x * sry + z * cry
            x, y = x * crz - y * srz, x * srz + y * crz
            return cx + x, cy + y, cz + z

        mi = self.mat_idx[mat_name]
        levels = [(-1.0, 0.72), (-0.88, 0.94), (-0.55, 1.0), (0.55, 1.0), (0.88, 0.94), (1.0, 0.72)]
        first = len(self.verts)
        for li, (zf, rf) in enumerate(levels):
            for j in range(segs):
                a = 2.0 * pi * j / segs
                lx = sx * rf * sgn_pow(cos(a), round_p)
                ly = sy * rf * sgn_pow(sin(a), round_p)
                lz = sz * zf
                vi = len(self.verts)
                self.verts.append(xform(lx, ly, lz))
                self.uvs_v.append((j / segs, li / (len(levels) - 1)))
                self._add_weight(vi, bw)
        for li in range(len(levels) - 1):
            r0 = first + li * segs
            r1 = first + (li + 1) * segs
            for j in range(segs):
                jn = (j + 1) % segs
                self.faces.append((r0 + j, r0 + jn, r1 + jn, r1 + j))
                self.face_mats.append(mi)
        cb = len(self.verts)
        self.verts.append(xform(0, 0, -sz))
        self.uvs_v.append((0.5, 0.0))
        self._add_weight(cb, bw)
        for j in range(segs):
            jn = (j + 1) % segs
            self.faces.append((cb, first + jn, first + j))
            self.face_mats.append(mi)

        ct = len(self.verts)
        self.verts.append(xform(0, 0, sz))
        self.uvs_v.append((0.5, 1.0))
        self._add_weight(ct, bw)
        last = first + (len(levels) - 1) * segs
        for j in range(segs):
            jn = (j + 1) % segs
            self.faces.append((ct, last + j, last + jn))
            self.face_mats.append(mi)

    def build(self, scene, rig):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        for m in self.materials:
            mesh.materials.append(m)
        for poly, mi in zip(mesh.polygons, self.face_mats):
            poly.material_index = mi
            poly.use_smooth = True

        uv_layer = mesh.uv_layers.new(name="UVMap")
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                uv_layer.data[li].uv = self.uvs_v[vi]

        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()

        obj = bpy.data.objects.new(self.name, mesh)
        scene.collection.objects.link(obj)
        for bname, vdict in self.weights.items():
            vg = obj.vertex_groups.new(name=bname)
            for vi, w in vdict.items():
                vg.add([vi], w, "REPLACE")
        obj.parent = rig
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = rig
        return obj


def build_head_sculpt(mb, head_b="Head"):
    """Build a realistic anatomically sculpted human head with jaw, brow, cheekbones, eye sockets, nose, lips & ears."""
    n_u = 36
    n_v = 24
    cz = 1.622
    rx_base = 0.095
    ry_base = 0.108
    rz_base = 0.123

    mi_skin = mb.mat_idx["Skin"]
    first = len(mb.verts)

    for iv in range(n_v + 1):
        v = iv / n_v
        phi = -0.48 * pi + 0.96 * pi * v
        sp, cp = sin(phi), cos(phi)
        for iu in range(n_u):
            th = -pi * 0.5 + 2.0 * pi * (iu / n_u)
            ct, st = cos(th), sin(th)
            x = rx_base * cp * ct
            y = ry_base * cp * st
            z = cz + rz_base * sp

            af = atan2(ct, -st)
            abs_af = abs(af)

            if sp < 0.0:
                jaw_t = min(1.0, -sp / 0.85)
                x *= 1.0 - 0.28 * jaw_t
                if st < 0.0:
                    chin_f = exp(-((af / 0.55) ** 2)) * exp(-(((sp + 0.68) / 0.25) ** 2))
                    y -= 0.014 * chin_f
                    z -= 0.008 * chin_f
                else:
                    y *= 1.0 - 0.36 * jaw_t
            else:
                cranium = exp(-(((sp - 0.35) / 0.45) ** 2))
                x *= 1.0 + 0.06 * cranium
                y *= 1.0 + 0.05 * cranium * (1.0 if st > 0 else 0.0)
                temple = exp(-(((abs_af - 0.92) / 0.24) ** 2)) * exp(-(((sp - 0.22) / 0.22) ** 2))
                x -= math.copysign(0.006 * temple, x)

            if st < -0.1:
                brow = exp(-(((sp - 0.22) / 0.11) ** 2)) * exp(-((af / 0.62) ** 2))
                y -= 0.009 * brow

                for side in (-1.0, 1.0):
                    eye_d = ((af - side * 0.36) / 0.19) ** 2 + ((sp - 0.05) / 0.12) ** 2
                    socket = exp(-eye_d)
                    y += 0.015 * socket

                    cheek_d = ((af - side * 0.56) / 0.26) ** 2 + ((sp + 0.15) / 0.18) ** 2
                    cheek = exp(-cheek_d)
                    y -= 0.009 * cheek
                    x += side * 0.006 * cheek

                if -0.28 < sp < 0.20:
                    bridge = exp(-((af / 0.13) ** 2)) * exp(-(((sp + 0.04) / 0.17) ** 2))
                    tip = exp(-((af / 0.16) ** 2)) * exp(-(((sp + 0.17) / 0.08) ** 2))
                    y -= 0.014 * bridge + 0.018 * tip
                    z -= 0.004 * tip
                    for side in (-1.0, 1.0):
                        ala = exp(-(((af - side * 0.14) / 0.075) ** 2)) * exp(-(((sp + 0.19) / 0.06) ** 2))
                        y -= 0.008 * ala
                        x += side * 0.004 * ala

                philtrum = exp(-((af / 0.09) ** 2)) * exp(-(((sp + 0.28) / 0.06) ** 2))
                y += 0.003 * philtrum

                mouth_w = exp(-((af / 0.30) ** 2))
                upper_lip = exp(-(((sp + 0.36) / 0.042) ** 2)) * mouth_w
                lip_crease = exp(-(((sp + 0.415) / 0.022) ** 2)) * mouth_w
                lower_lip = exp(-(((sp + 0.465) / 0.048) ** 2)) * exp(-((af / 0.25) ** 2))
                y -= 0.009 * upper_lip + 0.0095 * lower_lip
                y += 0.0055 * lip_crease

            vi = len(mb.verts)
            mb.verts.append((x, y, z))
            mb.uvs_v.append((iu / n_u, v))
            if z < 1.508:
                t = max(0.0, min(1.0, (1.508 - z) / 0.04))
                mb._add_weight(vi, {head_b: 1.0 - t * 0.5, "Torso": t * 0.5})
            else:
                mb._add_weight(vi, head_b)

    for iv in range(n_v):
        r0 = first + iv * n_u
        r1 = first + (iv + 1) * n_u
        for iu in range(n_u):
            iun = (iu + 1) % n_u
            mb.faces.append((r0 + iu, r0 + iun, r1 + iun, r1 + iu))
            mb.face_mats.append(mi_skin)

    # Subtle natural warm lips
    mb.sphere("Lip", head_b, 0.0, -0.100, 1.576, 0.026, 0.007, 0.0055, segs=14, rings_n=6)
    mb.sphere("Lip", head_b, 0.0, -0.099, 1.568, 0.022, 0.007, 0.006, segs=14, rings_n=6)

    # Expressive realistic eyes, eyelids, eyebrows & ears
    for side in (-1.0, 1.0):
        ex = side * 0.035
        ey = -0.093
        ez = 1.630
        mb.sphere("White", head_b, ex, ey, ez, 0.016, 0.014, 0.0145, segs=16, rings_n=10)
        mb.sphere("Iris", head_b, ex * 0.99, ey - 0.0105, ez, 0.0095, 0.006, 0.0095, segs=14, rings_n=8)
        mb.sphere("Pupil", head_b, ex * 0.99, ey - 0.0145, ez, 0.0048, 0.0032, 0.0048, segs=12, rings_n=6)
        # Upper eyelid arch + lash line
        mb.sphere("Skin", head_b, ex, ey - 0.003, ez + 0.010, 0.019, 0.013, 0.007, segs=14, rings_n=8, rot_y=side * 0.14)
        mb.sphere("Hair", head_b, ex, ey - 0.012, ez + 0.007, 0.0165, 0.0035, 0.0024, segs=12, rings_n=6, rot_y=side * 0.12)
        mb.sphere("Skin", head_b, ex, ey - 0.002, ez - 0.010, 0.017, 0.011, 0.0045, segs=12, rings_n=6)
        # Arched eyebrow
        mb.box_bevel("Hair", head_b, ex + side * 0.002, ey - 0.012, ez + 0.024, 0.021, 0.0048, 0.0042, rot_y=-side * 0.12, rot_z=side * 0.18, round_p=0.65, segs=12)
        # Ear
        mb.sphere("Skin", head_b, side * 0.098, 0.008, 1.620, 0.013, 0.020, 0.032, segs=14, rings_n=10, rot_y=-side * 0.18, rot_z=side * 0.25)
        mb.sphere("Skin", head_b, side * 0.095, 0.006, 1.594, 0.009, 0.012, 0.014, segs=10, rings_n=6)


def build_hand_sculpt(mb, side, bone_name):
    """Build an articulated realistic human hand with palm, thumb, and 4 gently curled fingers."""
    cx = side * 0.258
    cy = -0.024
    cz = 0.855
    mb.sphere("Skin", bone_name, cx, cy + 0.004, cz + 0.036, 0.025, 0.021, 0.024, segs=14, rings_n=8)
    mb.box_bevel("Skin", bone_name, cx + side * 0.004, cy - 0.006, cz - 0.018, 0.017, 0.036, 0.044, rot_y=-side * 0.06, round_p=0.55, segs=14)
    mb.sphere("Skin", bone_name, cx - side * 0.006, cy - 0.034, cz - 0.012, 0.014, 0.016, 0.022, segs=10, rings_n=8)
    mb.box_bevel("Skin", bone_name, cx - side * 0.012, cy - 0.051, cz - 0.045, 0.010, 0.011, 0.026, rot_x=0.38, rot_y=side * 0.18, round_p=0.75, segs=10)
    finger_specs = [
        (-0.026, 0.036, 0.0085, 0.0085),
        (-0.008, 0.040, 0.0088, 0.0088),
        (0.010, 0.037, 0.0082, 0.0082),
        (0.026, 0.029, 0.0072, 0.0072),
    ]
    for fy_off, flen, frx, fry in finger_specs:
        mb.box_bevel(
            "Skin", bone_name,
            cx + side * 0.005, cy + fy_off - 0.004, cz - 0.062 - flen * 0.35,
            frx, fry, flen * 0.52,
            rot_y=side * 0.16, round_p=0.8, segs=10,
        )
        mb.sphere(
            "Skin", bone_name,
            cx - side * 0.002, cy + fy_off - 0.004, cz - 0.064 - flen * 0.85,
            frx * 0.86, fry * 0.86, flen * 0.35,
            segs=10, rings_n=6, rot_y=side * 0.35,
        )


def build_sneaker(mb, side, bone_name):
    """Build a sculpted anatomical sneaker with sole, toe cap, ankle collar, tongue, and laces."""
    sx = side * 0.105
    mb.box_bevel("ShoeSole", bone_name, sx, -0.048, 0.022, 0.056, 0.128, 0.022, round_p=0.58, segs=20)
    mb.box_bevel("ShoeTrim", bone_name, sx, -0.048, 0.010, 0.058, 0.130, 0.006, round_p=0.58, segs=20)
    upper_rings = [
        (0.034, sx, -0.044, 0.052, 0.118, None, bone_name),
        (0.055, sx, -0.036, 0.050, 0.108, None, bone_name),
        (0.076, sx, -0.020, 0.046, 0.082, None, bone_name),
        (0.098, sx, -0.006, 0.044, 0.060, None, bone_name),
        (0.114, sx, 0.002, 0.043, 0.052, None, bone_name),
    ]
    mb.loft("ShoeUpper", upper_rings, n=22, uv_v_scale=1.0, uv_u_scale=2.0)
    mb.sphere("ShoeSole", bone_name, sx, -0.132, 0.045, 0.048, 0.042, 0.024, segs=16, rings_n=8)
    mb.box_bevel("ShoeSole", bone_name, sx, -0.056, 0.106, 0.031, 0.012, 0.030, rot_x=0.52, round_p=0.7, segs=12)
    mb.box_bevel("Leather", bone_name, sx, 0.062, 0.088, 0.030, 0.010, 0.024, round_p=0.65, segs=12)
    for k in range(4):
        mb.box_bevel("ShoeSole", bone_name, sx, -0.076 - k * 0.015, 0.093 - k * 0.008, 0.034, 0.0045, 0.0042, rot_x=0.35, round_p=0.8, segs=8)


def export_player():
    original = bpy.context.window.scene
    scene = bpy.data.scenes.new("SenggolWarga")
    bpy.context.window.scene = scene

    arm = bpy.data.armatures.new("Body")
    created_mats = []
    created_imgs = {}
    try:
        rig = bpy.data.objects.new("Rig", arm)
        scene.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        rig.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")

        bones = {
            "Torso": ((0.0, 0.0, 0.90), (0.0, 0.0, 1.44), None),
            "Head": ((0.0, 0.0, 1.45), (0.0, 0.0, 1.75), "Torso"),
        }
        for side_i, suffix in [(-1.0, "L"), (1.0, "R")]:
            bones["Arm" + suffix] = ((side_i * 0.200, 0.004, 1.385), (side_i * 0.238, 0.006, 1.115), "Torso")
            bones["Fore" + suffix] = ((side_i * 0.238, 0.006, 1.115), (side_i * 0.258, -0.024, 0.855), "Arm" + suffix)
            bones["Leg" + suffix] = ((side_i * 0.098, 0.0, 0.900), (side_i * 0.104, -0.008, 0.495), "Torso")
            bones["Shin" + suffix] = ((side_i * 0.104, -0.008, 0.495), (side_i * 0.105, 0.0, 0.110), "Leg" + suffix)

        for name, (a, b, parent) in bones.items():
            eb = arm.edit_bones.new(name)
            eb.head = a
            eb.tail = b
            if parent:
                eb.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")

        created_imgs = make_pbr_images()

        mats = [
            make_material("Skin", 0xba7a50, roughness=0.58, imgs=created_imgs, tex_key="Skin", normal_str=0.18, uv_scale=4.0),
            make_material("Lip", 0x9c5540, roughness=0.48, imgs=created_imgs, tex_key="Skin", normal_str=0.12, uv_scale=3.0),
            make_material("Shirt", 0xe59c2e, roughness=0.86, imgs=created_imgs, tex_key="Cotton", normal_str=0.38, uv_scale=6.0),
            make_material("Collar", 0xc47e1d, roughness=0.88, imgs=created_imgs, tex_key="Cotton", normal_str=0.40, uv_scale=7.0),
            make_material("Denim", 0x334d68, roughness=0.82, imgs=created_imgs, tex_key="Denim", normal_str=0.48, uv_scale=5.5),
            make_material("Hair", 0x1e1614, roughness=0.48, imgs=created_imgs, tex_key="Hair", normal_str=0.50, uv_scale=4.0),
            make_material("ShoeSole", 0xede5d3, roughness=0.72, imgs=created_imgs, tex_key="Leather", normal_str=0.18, uv_scale=4.0),
            make_material("ShoeUpper", 0x26323e, roughness=0.78, imgs=created_imgs, tex_key="Cotton", normal_str=0.38, uv_scale=5.0),
            make_material("ShoeTrim", 0x1d232a, roughness=0.82),
            make_material("Leather", 0x6b3a22, roughness=0.48, imgs=created_imgs, tex_key="Leather", normal_str=0.45, uv_scale=5.0),
            make_material("Gold", 0xd8a848, roughness=0.28, metallic=0.88),
            make_material("White", 0xf4eee6, roughness=0.18, clearcoat=0.6),
            make_material("Iris", 0x2a180f, roughness=0.12, clearcoat=0.9),
            make_material("Pupil", 0x080606, roughness=0.06, clearcoat=1.0),
            make_material("HatCap", 0xbe3424, roughness=0.84, imgs=created_imgs, tex_key="Cotton", normal_str=0.40, uv_scale=5.0),
            make_material("HatPeci", 0x18181c, roughness=0.92, imgs=created_imgs, tex_key="Cotton", normal_str=0.35, uv_scale=8.0),
            make_material("HijabCloth", 0x3c7d74, roughness=0.84, imgs=created_imgs, tex_key="Cotton", normal_str=0.35, uv_scale=6.0),
            make_material("BagPack", 0x2b5f59, roughness=0.82, imgs=created_imgs, tex_key="Denim", normal_str=0.45, uv_scale=4.5),
            make_material("BagTrim", 0x1d2a33, roughness=0.65, imgs=created_imgs, tex_key="Leather", normal_str=0.38, uv_scale=4.0),
            make_material("ApronCloth", 0x8c3028, roughness=0.86, imgs=created_imgs, tex_key="Cotton", normal_str=0.38, uv_scale=6.0),
            make_material("GlassesFrame", 0x1f1c1a, roughness=0.26, metallic=0.65),
            make_material("GlassesLens", 0xdceef5, roughness=0.08, metallic=0.1, clearcoat=1.0),
        ]
        created_mats.extend(mats)

        # 1. CORE BODY MESH ("Warga")
        body = MeshBuilder("Warga", mats)

        neck_rings = [
            (1.415, 0.0, 0.008, 0.064, 0.062, None, "Torso"),
            (1.448, 0.0, 0.004, 0.056, 0.056, None, {"Torso": 0.65, "Head": 0.35}),
            (1.478, 0.0, 0.001, 0.053, 0.054, None, {"Torso": 0.25, "Head": 0.75}),
            (1.516, 0.0, -0.002, 0.055, 0.056, None, "Head"),
        ]
        body.loft("Skin", neck_rings, n=22, close_caps=False)

        build_head_sculpt(body, "Head")

        def shirt_fold(a, t):
            chest_bump = -0.012 * exp(-(((t - 0.68) / 0.18) ** 2)) * max(0.0, -sin(a)) ** 1.6
            back_curve = 0.008 * exp(-(((t - 0.65) / 0.22) ** 2)) * max(0.0, sin(a)) ** 1.5
            wrinkle = 0.004 * (sin(a * 5.0 + t * 9.0) + 0.5 * cos(a * 9.0 - t * 14.0)) * (1.0 - 0.6 * t)
            return wrinkle * cos(a), chest_bump + back_curve + wrinkle * sin(a), 0.0

        torso_rings = [
            (0.905, 0.0, 0.002, 0.168, 0.118, shirt_fold, "Torso"),
            (0.922, 0.0, 0.002, 0.174, 0.123, shirt_fold, "Torso"),
            (0.955, 0.0, 0.004, 0.162, 0.116, shirt_fold, "Torso"),
            (1.030, 0.0, 0.008, 0.158, 0.115, shirt_fold, "Torso"),
            (1.135, 0.0, 0.005, 0.172, 0.123, shirt_fold, "Torso"),
            (1.245, 0.0, 0.000, 0.194, 0.132, shirt_fold, "Torso"),
            (1.340, 0.0, 0.002, 0.214, 0.126, shirt_fold, "Torso"),
            (1.402, 0.0, 0.005, 0.196, 0.104, shirt_fold, "Torso"),
            (1.434, 0.0, 0.006, 0.125, 0.084, None, "Torso"),
            (1.448, 0.0, 0.005, 0.072, 0.068, None, "Torso"),
        ]
        body.loft("Shirt", torso_rings, n=36, uv_v_scale=2.2, uv_u_scale=2.6)

        collar_rings = [
            (1.434, 0.0, 0.004, 0.078, 0.074, None, "Torso"),
            (1.452, 0.0, 0.004, 0.074, 0.070, None, "Torso"),
            (1.456, 0.0, 0.004, 0.062, 0.060, None, "Torso"),
        ]
        body.loft("Collar", collar_rings, n=24, close_caps=False)

        pelvis_rings = [
            (0.840, 0.0, 0.004, 0.166, 0.116, None, "Torso"),
            (0.885, 0.0, 0.006, 0.174, 0.125, None, "Torso"),
            (0.928, 0.0, 0.002, 0.162, 0.114, None, "Torso"),
        ]
        body.loft("Denim", pelvis_rings, n=28, uv_v_scale=0.6, uv_u_scale=2.2)

        belt_rings = [
            (0.902, 0.0, 0.002, 0.166, 0.118, None, "Torso"),
            (0.926, 0.0, 0.002, 0.167, 0.119, None, "Torso"),
        ]
        body.loft("Leather", belt_rings, n=28, close_caps=False)
        body.box_bevel("Gold", "Torso", 0.0, -0.120, 0.914, 0.022, 0.007, 0.016, round_p=0.45, segs=12)

        for side_i, suffix in [(-1.0, "L"), (1.0, "R")]:
            arm_b = "Arm" + suffix
            fore_b = "Fore" + suffix
            leg_b = "Leg" + suffix
            shin_b = "Shin" + suffix

            sleeve_rings = [
                (1.195, side_i * 0.228, 0.005, 0.069, 0.072, None, arm_b),
                (1.210, side_i * 0.227, 0.005, 0.074, 0.076, None, arm_b),
                (1.285, side_i * 0.219, 0.005, 0.076, 0.078, None, {arm_b: 0.9, "Torso": 0.1}),
                (1.360, side_i * 0.204, 0.004, 0.077, 0.078, None, {arm_b: 0.65, "Torso": 0.35}),
                (1.412, side_i * 0.172, 0.005, 0.062, 0.066, None, {arm_b: 0.25, "Torso": 0.75}),
            ]
            body.loft("Shirt", sleeve_rings, n=22, uv_v_scale=0.9, uv_u_scale=1.2)

            arm_skin_rings = [
                (0.862, side_i * 0.257, -0.024, 0.027, 0.023, None, fore_b),
                (0.935, side_i * 0.253, -0.015, 0.036, 0.034, None, fore_b),
                (1.030, side_i * 0.245, -0.003, 0.047, 0.045, None, fore_b),
                (1.095, side_i * 0.240, 0.005, 0.044, 0.044, None, {fore_b: 0.72, arm_b: 0.28}),
                (1.135, side_i * 0.236, 0.006, 0.046, 0.047, None, {fore_b: 0.28, arm_b: 0.72}),
                (1.225, side_i * 0.226, 0.005, 0.052, 0.054, None, arm_b),
                (1.310, side_i * 0.212, 0.004, 0.055, 0.056, None, arm_b),
            ]
            body.loft("Skin", arm_skin_rings, n=20, uv_v_scale=1.6, uv_u_scale=1.0)
            build_hand_sculpt(body, side_i, fore_b)

            def denim_wrinkle(a, t):
                knee_b = exp(-(((t - 0.52) / 0.12) ** 2))
                cuff_b = exp(-(((t - 0.06) / 0.06) ** 2))
                f = 0.005 * (knee_b + cuff_b) * sin(a * 4.0 + t * 18.0)
                return f * cos(a), f * sin(a), 0.0

            leg_rings = [
                (0.112, side_i * 0.105, 0.000, 0.054, 0.059, denim_wrinkle, shin_b),
                (0.132, side_i * 0.105, 0.000, 0.062, 0.067, denim_wrinkle, shin_b),
                (0.215, side_i * 0.105, 0.002, 0.061, 0.068, denim_wrinkle, shin_b),
                (0.355, side_i * 0.104, 0.007, 0.072, 0.079, denim_wrinkle, shin_b),
                (0.465, side_i * 0.104, -0.004, 0.066, 0.072, denim_wrinkle, {shin_b: 0.72, leg_b: 0.28}),
                (0.520, side_i * 0.103, -0.007, 0.070, 0.076, denim_wrinkle, {shin_b: 0.28, leg_b: 0.72}),
                (0.660, side_i * 0.101, -0.002, 0.083, 0.091, denim_wrinkle, leg_b),
                (0.810, side_i * 0.096, 0.002, 0.092, 0.102, denim_wrinkle, {leg_b: 0.85, "Torso": 0.15}),
                (0.895, side_i * 0.088, 0.003, 0.090, 0.100, None, {leg_b: 0.45, "Torso": 0.55}),
            ]
            body.loft("Denim", leg_rings, n=24, uv_v_scale=2.5, uv_u_scale=1.6)
            body.box_bevel("Denim", leg_b, side_i * 0.181, 0.000, 0.675, 0.012, 0.048, 0.056, round_p=0.45, segs=12)
            body.box_bevel("Leather", leg_b, side_i * 0.188, 0.008, 0.712, 0.008, 0.022, 0.010, round_p=0.5, segs=8)
            build_sneaker(body, side_i, shin_b)

        body.build(scene, rig)

        # 2. SCULPTED SHORT HAIR ("HairShort") - tucked cleanly under cap/peci crown
        hair_short = MeshBuilder("HairShort", mats)
        hs_rings = [
            (1.580, 0.0, 0.058, 0.082, 0.060, None, "Head"),
            (1.630, 0.0, 0.044, 0.100, 0.082, None, "Head"),
            (1.680, 0.0, 0.022, 0.104, 0.098, None, "Head"),
            (1.716, 0.0, 0.008, 0.098, 0.105, None, "Head"),
            (1.744, 0.0, 0.010, 0.078, 0.088, None, "Head"),
            (1.758, 0.0, 0.012, 0.040, 0.045, None, "Head"),
        ]
        hair_short.loft("Hair", hs_rings, n=26, uv_v_scale=1.5, uv_u_scale=2.5)
        bangs = [
            (-0.056, -0.076, 1.686, 0.024, 0.026, 0.018, 0.1, 0.2, 0.3),
            (-0.022, -0.091, 1.690, 0.030, 0.022, 0.018, 0.15, 0.1, 0.1),
            (0.016, -0.092, 1.692, 0.032, 0.022, 0.018, 0.12, -0.1, -0.1),
            (0.052, -0.080, 1.687, 0.025, 0.025, 0.018, 0.1, -0.2, -0.25),
            (-0.094, -0.015, 1.632, 0.012, 0.018, 0.034, 0.0, 0.0, 0.1),
            (0.094, -0.015, 1.632, 0.012, 0.018, 0.034, 0.0, 0.0, -0.1),
        ]
        for bx, by, bz, rx, ry, rz, rrx, rry, rrz in bangs:
            hair_short.sphere("Hair", "Head", bx, by, bz, rx, ry, rz, segs=12, rings_n=8, rot_x=rrx, rot_y=rry, rot_z=rrz)
        hair_short.build(scene, rig)

        # 3. SCULPTED HAIR BUN / KONDE ("HairBun")
        hair_bun = MeshBuilder("HairBun", mats)
        hair_bun.loft("Hair", hs_rings, n=24, uv_v_scale=1.5, uv_u_scale=2.5)
        hair_bun.sphere("Hair", "Head", 0.0, 0.124, 1.656, 0.062, 0.050, 0.058, segs=18, rings_n=12)
        hair_bun.sphere("Gold", "Head", 0.0, 0.102, 1.692, 0.028, 0.012, 0.010, segs=12, rings_n=6)
        for side_i in (-1.0, 1.0):
            hair_bun.sphere("Hair", "Head", side_i * 0.048, -0.088, 1.704, 0.048, 0.028, 0.025, segs=12, rings_n=8, rot_z=-side_i * 0.35)
        hair_bun.build(scene, rig)

        # 4. BASEBALL CAP ("Accessory_Cap") - snug fit with curved arched visor
        cap = MeshBuilder("Accessory_Cap", mats)
        cap_rings = [
            (1.674, 0.0, 0.008, 0.109, 0.118, None, "Head"),
            (1.712, 0.0, 0.006, 0.111, 0.121, None, "Head"),
            (1.748, 0.0, 0.008, 0.098, 0.109, None, "Head"),
            (1.774, 0.0, 0.010, 0.062, 0.072, None, "Head"),
            (1.784, 0.0, 0.010, 0.018, 0.020, None, "Head"),
        ]
        cap.loft("HatCap", cap_rings, n=28, uv_v_scale=1.2, uv_u_scale=2.2)
        cap.sphere("HatCap", "Head", 0.0, 0.010, 1.788, 0.012, 0.012, 0.006, segs=10, rings_n=6)

        brim_n = 20
        mi_cap = cap.mat_idx["HatCap"]
        rows = [(0.096, 0.000), (0.145, -0.006), (0.190, -0.016)]
        stride = brim_n + 1
        top_start = len(cap.verts)
        for ri, (rad, z_drop) in enumerate(rows):
            for j in range(stride):
                a = -pi * 0.44 + pi * 0.88 * (j / brim_n)
                bx = sin(a) * rad * 0.96
                by = -cos(a) * rad - 0.010
                bz = 1.680 + z_drop - 0.016 * (sin(a) ** 2) * (ri / 2.0)
                vi = len(cap.verts)
                cap.verts.append((bx, by, bz + 0.004))
                cap.uvs_v.append((j / brim_n, ri / 2.0))
                cap._add_weight(vi, "Head")
        bot_start = len(cap.verts)
        for ri, (rad, z_drop) in enumerate(rows):
            for j in range(stride):
                a = -pi * 0.44 + pi * 0.88 * (j / brim_n)
                bx = sin(a) * rad * 0.96
                by = -cos(a) * rad - 0.010
                bz = 1.680 + z_drop - 0.016 * (sin(a) ** 2) * (ri / 2.0)
                vi = len(cap.verts)
                cap.verts.append((bx, by, bz - 0.004))
                cap.uvs_v.append((j / brim_n, ri / 2.0))
                cap._add_weight(vi, "Head")
        for ri in range(len(rows) - 1):
            for j in range(brim_n):
                t0, t1 = top_start + ri * stride + j, top_start + (ri + 1) * stride + j
                cap.faces.append((t0, t0 + 1, t1 + 1, t1))
                cap.face_mats.append(mi_cap)
                b0, b1 = bot_start + ri * stride + j, bot_start + (ri + 1) * stride + j
                cap.faces.append((b0, b1, b1 + 1, b0 + 1))
                cap.face_mats.append(mi_cap)
        last_off = (len(rows) - 1) * stride
        for j in range(brim_n):
            cap.faces.append((top_start + last_off + j, top_start + last_off + j + 1, bot_start + last_off + j + 1, bot_start + last_off + j))
            cap.face_mats.append(mi_cap)
        cap.box_bevel("Gold", "Head", 0.0, -0.118, 1.724, 0.022, 0.005, 0.014, rot_x=-0.20, round_p=0.5, segs=10)
        cap.box_bevel("Leather", "Head", 0.0, 0.124, 1.682, 0.044, 0.007, 0.009, round_p=0.5, segs=10)
        cap.build(scene, rig)

        # 5. INDONESIAN PECI / SONGKOK ("Accessory_Peci")
        peci = MeshBuilder("Accessory_Peci", mats)
        def peci_shape(a, t):
            return 0.0, 0.0, -0.011 * (t ** 2) * (cos(a) ** 2)

        peci_rings = [
            (1.688, 0.0, 0.008, 0.106, 0.122, None, "Head"),
            (1.730, 0.0, 0.008, 0.104, 0.124, peci_shape, "Head"),
            (1.774, 0.0, 0.008, 0.098, 0.122, peci_shape, "Head"),
            (1.786, 0.0, 0.008, 0.076, 0.108, peci_shape, "Head"),
        ]
        peci.loft("HatPeci", peci_rings, n=28, uv_v_scale=1.0, uv_u_scale=2.2)
        peci.build(scene, rig)

        # 6. INDONESIAN HIJAB / KERUDUNG ("Accessory_Hijab") - open sculpted face frame + graceful shawl
        hijab = MeshBuilder("Accessory_Hijab", mats)
        def hijab_fold(a, t):
            drape = 0.006 * sin(a * 6.0 + t * 5.0) * (1.0 - t)
            front_open = 0.0
            if 0.44 < t < 0.88 and sin(a) < -0.25:
                opening = sin((t - 0.44) / 0.44 * pi)
                front_open = 0.072 * (-sin(a) - 0.25) * opening
            return drape * cos(a), front_open + drape * sin(a), 0.0

        hijab_rings = [
            (1.245, 0.0, 0.002, 0.222, 0.162, hijab_fold, "Torso"),
            (1.320, 0.0, 0.002, 0.228, 0.158, hijab_fold, "Torso"),
            (1.395, 0.0, 0.004, 0.205, 0.138, hijab_fold, {"Torso": 0.85, "Head": 0.15}),
            (1.462, 0.0, 0.006, 0.106, 0.104, None, {"Torso": 0.4, "Head": 0.6}),
            (1.522, 0.0, 0.012, 0.102, 0.112, hijab_fold, "Head"),
            (1.605, 0.0, 0.024, 0.112, 0.120, hijab_fold, "Head"),
            (1.680, 0.0, 0.018, 0.114, 0.122, hijab_fold, "Head"),
            (1.734, 0.0, 0.012, 0.102, 0.114, None, "Head"),
            (1.766, 0.0, 0.014, 0.062, 0.074, None, "Head"),
        ]
        hijab.loft("HijabCloth", hijab_rings, n=32, uv_v_scale=2.4, uv_u_scale=2.5)
        hijab.sphere("HijabCloth", "Head", 0.0, 0.104, 1.662, 0.064, 0.056, 0.060, segs=16, rings_n=10)
        hijab.build(scene, rig)

        # 7. BACKPACK ("Accessory_Bag") - sleek hugging daypack
        bag = MeshBuilder("Accessory_Bag", mats)
        bag.box_bevel("BagTrim", "Torso", 0.0, 0.150, 1.195, 0.138, 0.052, 0.178, round_p=0.52, segs=20)
        bag.box_bevel("BagPack", "Torso", 0.0, 0.165, 1.195, 0.134, 0.054, 0.174, round_p=0.52, segs=20)
        bag.box_bevel("Leather", "Torso", 0.0, 0.208, 1.296, 0.124, 0.022, 0.060, round_p=0.5, segs=16)
        bag.box_bevel("BagPack", "Torso", 0.0, 0.213, 1.304, 0.120, 0.022, 0.054, round_p=0.5, segs=16)
        bag.box_bevel("BagTrim", "Torso", 0.0, 0.220, 1.112, 0.106, 0.024, 0.064, round_p=0.5, segs=16)
        bag.box_bevel("BagPack", "Torso", 0.0, 0.226, 1.112, 0.102, 0.024, 0.058, round_p=0.5, segs=16)
        bag.box_bevel("Leather", "Torso", 0.0, 0.251, 1.120, 0.036, 0.005, 0.015, round_p=0.45, segs=10)
        bag.box_bevel("ShoeSole", "Torso", 0.0, 0.255, 1.120, 0.022, 0.003, 0.006, round_p=0.45, segs=8)
        bag.box_bevel("BagTrim", "Torso", 0.142, 0.168, 1.110, 0.022, 0.034, 0.052, round_p=0.6, segs=12)
        bag.box_bevel("Leather", "Torso", 0.0, 0.160, 1.380, 0.042, 0.012, 0.018, round_p=0.65, segs=12)
        for side_i in (-1.0, 1.0):
            bag.box_bevel("BagTrim", "Torso", side_i * 0.132, 0.004, 1.355, 0.024, 0.132, 0.054, round_p=0.6, segs=16)
            bag.box_bevel("BagTrim", "Torso", side_i * 0.132, -0.122, 1.198, 0.022, 0.012, 0.132, round_p=0.5, segs=12)
            bag.box_bevel("Leather", "Torso", side_i * 0.078, 0.240, 1.244, 0.012, 0.006, 0.062, round_p=0.45, segs=10)
            bag.box_bevel("Gold", "Torso", side_i * 0.078, 0.247, 1.212, 0.017, 0.005, 0.011, round_p=0.4, segs=10)
        bag.build(scene, rig)

        # 8. SLEEK CONTOURED WARUNG APRON ("Accessory_Apron")
        apron = MeshBuilder("Accessory_Apron", mats)
        # Thin curved front cloth shell wrapping cleanly around waist & chest
        apron_n = 16
        mi_apron = apron.mat_idx["ApronCloth"]
        apron_rows = [
            (0.660, 0.170, 0.142, 0.52),  # skirt hem at mid-thigh
            (0.800, 0.178, 0.144, 0.50),  # hip
            (0.920, 0.184, 0.140, 0.48),  # waist band
            (1.060, 0.160, 0.146, 0.34),  # lower bib
            (1.200, 0.154, 0.158, 0.28),  # chest bib
            (1.310, 0.142, 0.156, 0.24),  # top bib edge
        ]
        a_stride = apron_n + 1
        a_out = len(apron.verts)
        for ri, (az, rx, ry, span) in enumerate(apron_rows):
            for j in range(a_stride):
                th = -pi * 0.5 - span * pi + (2.0 * span * pi) * (j / apron_n)
                vi = len(apron.verts)
                apron.verts.append((rx * cos(th), ry * sin(th), az))
                apron.uvs_v.append((j / apron_n, ri / (len(apron_rows) - 1)))
                apron._add_weight(vi, "Torso")
        a_in = len(apron.verts)
        for ri, (az, rx, ry, span) in enumerate(apron_rows):
            for j in range(a_stride):
                th = -pi * 0.5 - span * pi + (2.0 * span * pi) * (j / apron_n)
                vi = len(apron.verts)
                apron.verts.append(((rx - 0.007) * cos(th), (ry - 0.007) * sin(th), az))
                apron.uvs_v.append((j / apron_n, ri / (len(apron_rows) - 1)))
                apron._add_weight(vi, "Torso")
        for ri in range(len(apron_rows) - 1):
            for j in range(apron_n):
                o0, o1 = a_out + ri * a_stride + j, a_out + (ri + 1) * a_stride + j
                apron.faces.append((o0, o0 + 1, o1 + 1, o1))
                apron.face_mats.append(mi_apron)
                i0, i1 = a_in + ri * a_stride + j, a_in + (ri + 1) * a_stride + j
                apron.faces.append((i0, i1, i1 + 1, i0 + 1))
                apron.face_mats.append(mi_apron)
        # Front pocket + waist tie strip
        apron.box_bevel("ShoeSole", "Torso", 0.0, -0.141, 0.855, 0.072, 0.007, 0.044, round_p=0.4, segs=10)
        apron.loft("ApronCloth", [
            (0.908, 0.0, 0.002, 0.175, 0.128, None, "Torso"),
            (0.928, 0.0, 0.002, 0.175, 0.128, None, "Torso"),
        ], n=24, close_caps=False)
        apron.build(scene, rig)

        # 9. GLASSES ("Accessory_Glasses")
        glasses = MeshBuilder("Accessory_Glasses", mats)
        for side_i in (-1.0, 1.0):
            gx = side_i * 0.036
            glasses.box_bevel("GlassesFrame", "Head", gx, -0.111, 1.630, 0.024, 0.004, 0.019, round_p=0.72, segs=14)
            glasses.box_bevel("GlassesLens", "Head", gx, -0.112, 1.630, 0.019, 0.002, 0.014, round_p=0.72, segs=12)
            glasses.box_bevel("GlassesFrame", "Head", side_i * 0.078, -0.048, 1.633, 0.0035, 0.062, 0.004, rot_z=-side_i * 0.25, round_p=0.5, segs=8)
        glasses.box_bevel("GlassesFrame", "Head", 0.0, -0.113, 1.633, 0.015, 0.0035, 0.0035, round_p=0.5, segs=8)
        glasses.build(scene, rig)

        path = Path(__file__).resolve().parents[1] / "src/Game/wwwroot/warga.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(path),
            use_active_scene=True,
            export_format="GLB",
            export_image_format="JPEG",
            export_image_quality=82,
        )
        print(f"Exported {path} ({path.stat().st_size // 1024} KB)")
    finally:
        bpy.context.window.scene = original
        for obj in list(scene.objects):
            data = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)
            if isinstance(data, bpy.types.Mesh):
                bpy.data.meshes.remove(data)
        bpy.data.armatures.remove(arm)
        bpy.data.scenes.remove(scene)
        for mat in created_mats:
            bpy.data.materials.remove(mat)
        for img in created_imgs.values():
            bpy.data.images.remove(img)


if __name__ == "__main__":
    export_player()
