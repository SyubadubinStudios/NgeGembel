"""Build a realistic rigged Indonesian orange tabby cat (oyen.glb) with tabby fur PBR textures."""
import bpy
import bmesh
import math
import tempfile
from math import sin, cos, pi, exp, atan2
from pathlib import Path
import numpy as np


def make_cat_textures():
    """Generate tileable/mapped orange mackerel tabby fur Albedo, Normal, and ORM maps."""
    tmp_dir = Path(tempfile.mkdtemp(prefix="ngegembel_cat_"))
    imgs = {}

    def save_load(name, arr_rgba, non_color=False):
        if name in bpy.data.images and bpy.data.images[name].users == 0:
            bpy.data.images.remove(bpy.data.images[name])
        h, w, _ = arr_rgba.shape
        raw = bpy.data.images.new(name + "_tmp", width=w, height=h, alpha=False)
        raw.pixels.foreach_set(np.clip(arr_rgba, 0.0, 1.0).astype(np.float32).ravel())
        raw.update()
        p = tmp_dir / f"{name}.png"
        raw.filepath_raw = str(p)
        raw.file_format = "PNG"
        raw.save()
        bpy.data.images.remove(raw)
        img = bpy.data.images.load(str(p))
        img.name = name
        if non_color:
            img.colorspace_settings.name = "Non-Color"
        img.pack()
        p.unlink(missing_ok=True)
        imgs[name] = img
        return img

    rng = np.random.default_rng(77)
    N = 256
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N

    # Fine directional fur strands along V (body length) with slight organic wave
    wave = 0.015 * np.sin(y * 2 * pi * 6.0)
    fur1 = np.sin((x + wave) * 2 * pi * 74.0 + 0.5 * np.sin(y * 2 * pi * 18.0))
    fur2 = np.sin((x - wave) * 2 * pi * 138.0 + 0.7 * np.cos(y * 2 * pi * 31.0))
    fur_noise = 0.55 * fur1 + 0.30 * fur2 + 0.15 * rng.normal(0, 1, (N, N))

    # Mackerel tabby stripes: warm ginger base with darker russet stripes & soft lighter belly band
    stripe_wave = np.sin(y * 2 * pi * 7.0 + 0.45 * np.sin(x * 2 * pi * 2.0))
    stripe_mask = np.clip((stripe_wave - 0.18) * 1.45, 0.0, 1.0)
    # Soft belly lightening near u ~ 0.75 (ventral side: a = -pi/2 -> sin(a)=-1 -> u=0.75)
    belly = np.exp(-(((np.sin(x * 2 * pi) + 1.0) / 0.55) ** 2))

    # Linear RGB colors for warm Indonesian Oyen
    base_col = np.array([0.82, 0.28, 0.04], dtype=np.float32)
    stripe_col = np.array([0.40, 0.10, 0.015], dtype=np.float32)
    cream_col = np.array([0.92, 0.78, 0.56], dtype=np.float32)

    col = (
        base_col[None, None, :] * (1.0 - 0.72 * stripe_mask[..., None])
        + stripe_col[None, None, :] * (0.72 * stripe_mask[..., None])
    )
    col = col * (1.0 - 0.65 * belly[..., None]) + cream_col[None, None, :] * (0.65 * belly[..., None])
    col = np.clip(col * (1.0 + 0.09 * fur_noise[..., None]), 0.0, 1.0)

    albedo = np.ones((N, N, 4), dtype=np.float32)
    albedo[..., :3] = col
    save_load("OyenFurAlbedo", albedo, non_color=False)

    # Normal map from fur strands
    gx = (np.roll(fur_noise, -1, axis=1) - np.roll(fur_noise, 1, axis=1)) * 0.5
    gy = (np.roll(fur_noise, -1, axis=0) - np.roll(fur_noise, 1, axis=0)) * 0.5
    nx, ny, nz = -gx * 1.1, -gy * 0.55, np.ones_like(fur_noise)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    nor = np.ones((N, N, 4), dtype=np.float32)
    nor[..., 0] = (nx / norm) * 0.5 + 0.5
    nor[..., 1] = (ny / norm) * 0.5 + 0.5
    nor[..., 2] = (nz / norm) * 0.5 + 0.5
    save_load("OyenFurNor", nor, non_color=True)

    # ORM map: soft fuzzy matte fur
    orm = np.ones((N, N, 4), dtype=np.float32)
    orm[..., 0] = 1.0
    orm[..., 1] = np.clip(0.88 + 0.06 * fur_noise, 0.76, 0.96)
    orm[..., 2] = 0.0
    save_load("OyenFurORM", orm, non_color=True)

    try:
        tmp_dir.rmdir()
    except OSError:
        pass
    return imgs


def make_mat(name, col_rgb=None, roughness=0.82, metallic=0.0, clearcoat=0.0, imgs=None, use_tabby=False):
    if name in bpy.data.materials and bpy.data.materials[name].users == 0:
        bpy.data.materials.remove(bpy.data.materials[name])
    m = bpy.data.materials.new(name)
    m.name = name
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    if col_rgb is not None:
        bsdf.inputs["Base Color"].default_value = (*col_rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = 0.04

    if imgs and use_tabby:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1.0, 1.5, 1.0)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

        ta = nt.nodes.new("ShaderNodeTexImage")
        ta.image = imgs["OyenFurAlbedo"]
        nt.links.new(mp.outputs["Vector"], ta.inputs["Vector"])
        nt.links.new(ta.outputs["Color"], bsdf.inputs["Base Color"])

        to = nt.nodes.new("ShaderNodeTexImage")
        to.image = imgs["OyenFurORM"]
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(mp.outputs["Vector"], to.inputs["Vector"])
        nt.links.new(to.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = imgs["OyenFurNor"]
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.45
        nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    elif imgs and name == "CatCream":
        tc = nt.nodes.new("ShaderNodeTexCoord")
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = imgs["OyenFurNor"]
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.35
        nt.links.new(tc.outputs["UV"], tn.inputs["Vector"])
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


class CatBuilder:
    def __init__(self, mats):
        self.mats = mats
        self.mi = {m.name.split(".")[0]: i for i, m in enumerate(mats)}
        self.verts = []
        self.uvs = []
        self.faces = []
        self.fmats = []
        self.weights = {}

    def _w(self, vi, bw):
        if isinstance(bw, str):
            self.weights.setdefault(bw, {})[vi] = 1.0
        else:
            for b, w in bw.items():
                if w > 0.001:
                    self.weights.setdefault(b, {})[vi] = w

    def tube_along_spine(self, mat_name, frames, n=24, close_caps=True, v_scale=1.0, tip_mat=None, tip_rings=0):
        """
        frames: list of (cx, cy, cz, tangent_y, tangent_z, rx, rz, bw)
        Cross-section plane lies perpendicular to spine tangent in YZ plane!
        Duplicates seam vertex at j=n (u=1.0) so UV wrapping has zero seam artifacts.
        """
        mi = self.mi[mat_name]
        mi_tip = self.mi[tip_mat] if tip_mat else mi
        first = len(self.verts)
        m = len(frames)
        stride = n + 1
        for fi, (cx, cy, cz, ty, tz, rx, rz, bw) in enumerate(frames):
            tlen = math.hypot(ty, tz) + 1e-8
            ty, tz = ty / tlen, tz / tlen
            ny, nz = -tz, ty
            if nz < 0:
                ny, nz = -ny, -nz
            v = (fi / max(1, m - 1)) * v_scale
            for j in range(stride):
                a = 2.0 * pi * (j % n) / n
                ca, sa = cos(a), sin(a)
                px = cx + rx * ca
                py = cy + rz * sa * ny
                pz = cz + rz * sa * nz
                vi = len(self.verts)
                self.verts.append((px, py, pz))
                self.uvs.append((j / n, v))
                self._w(vi, bw)

        for fi in range(m - 1):
            r0 = first + fi * stride
            r1 = first + (fi + 1) * stride
            fmat = mi_tip if (tip_rings > 0 and fi >= m - 1 - tip_rings) else mi
            for j in range(n):
                self.faces.append((r0 + j, r0 + j + 1, r1 + j + 1, r1 + j))
                self.fmats.append(fmat)

        if close_caps:
            cx0, cy0, cz0, _, _, _, _, bw0 = frames[0]
            c0 = len(self.verts)
            self.verts.append((cx0, cy0, cz0))
            self.uvs.append((0.5, 0.0))
            self._w(c0, bw0)
            for j in range(n):
                self.faces.append((c0, first + j + 1, first + j))
                self.fmats.append(mi)

            cx1, cy1, cz1, _, _, _, _, bw1 = frames[-1]
            c1 = len(self.verts)
            self.verts.append((cx1, cy1, cz1))
            self.uvs.append((0.5, v_scale))
            self._w(c1, bw1)
            last = first + (m - 1) * stride
            for j in range(n):
                self.faces.append((c1, last + j, last + j + 1))
                self.fmats.append(mi_tip if tip_rings > 0 else mi)

    def loft_z(self, mat_name, rings, n=18, close_caps=True):
        """rings: (z, cx, cy, rx, ry, bw)"""
        mi = self.mi[mat_name]
        first = len(self.verts)
        m = len(rings)
        stride = n + 1
        for ri, (z, cx, cy, rx, ry, bw) in enumerate(rings):
            v = ri / max(1, m - 1)
            for j in range(stride):
                a = 2.0 * pi * (j % n) / n
                vi = len(self.verts)
                self.verts.append((cx + rx * cos(a), cy + ry * sin(a), z))
                self.uvs.append((j / n, v))
                self._w(vi, bw)
        for ri in range(m - 1):
            r0 = first + ri * stride
            r1 = first + (ri + 1) * stride
            for j in range(n):
                self.faces.append((r0 + j, r0 + j + 1, r1 + j + 1, r1 + j))
                self.fmats.append(mi)
        if close_caps:
            z0, cx0, cy0, _, _, bw0 = rings[0]
            c0 = len(self.verts)
            self.verts.append((cx0, cy0, z0))
            self.uvs.append((0.5, 0.0))
            self._w(c0, bw0)
            for j in range(n):
                self.faces.append((c0, first + j + 1, first + j))
                self.fmats.append(mi)
            z1, cx1, cy1, _, _, bw1 = rings[-1]
            c1 = len(self.verts)
            self.verts.append((cx1, cy1, z1))
            self.uvs.append((0.5, 1.0))
            self._w(c1, bw1)
            last = first + (m - 1) * stride
            for j in range(n):
                self.faces.append((c1, last + j, last + j + 1))
                self.fmats.append(mi)

    def sphere(self, mat_name, bw, cx, cy, cz, rx, ry, rz, segs=16, rings=10, rot_x=0.0, rot_y=0.0, rot_z=0.0):
        mi = self.mi[mat_name]
        crx, srx = cos(rot_x), sin(rot_x)
        cry, sry = cos(rot_y), sin(rot_y)
        crz, srz = cos(rot_z), sin(rot_z)

        def xf(x, y, z):
            y, z = y * crx - z * srx, y * srx + z * crx
            x, z = x * cry + z * sry, -x * sry + z * cry
            x, y = x * crz - y * srz, x * srz + y * crz
            return cx + x, cy + y, cz + z

        first = len(self.verts)
        for ri in range(rings + 1):
            phi = -pi * 0.5 + pi * (ri / rings)
            cp, sp = cos(phi), sin(phi)
            for j in range(segs):
                th = 2.0 * pi * j / segs
                vi = len(self.verts)
                self.verts.append(xf(rx * cp * cos(th), ry * cp * sin(th), rz * sp))
                self.uvs.append((j / segs, ri / rings))
                self._w(vi, bw)
        for ri in range(rings):
            r0 = first + ri * segs
            r1 = first + (ri + 1) * segs
            for j in range(segs):
                jn = (j + 1) % segs
                self.faces.append((r0 + j, r0 + jn, r1 + jn, r1 + j))
                self.fmats.append(mi)


def build_cat_head(cb):
    """Build a sculpted realistic feline head (facing -Y) with cheek fluff, muzzle, ears, eyes & whiskers."""
    # Center of cat skull
    cy0, cz0 = -0.255, 0.315
    rx0, ry0, rz0 = 0.088, 0.088, 0.082
    n_u, n_v = 30, 20
    stride_u = n_u + 1
    mi = cb.mi["CatTabby"]
    first = len(cb.verts)

    for iv in range(n_v + 1):
        v = iv / n_v
        phi = -0.48 * pi + 0.96 * pi * v
        sp, cp = sin(phi), cos(phi)
        for iu in range(stride_u):
            th = -pi * 0.5 + 2.0 * pi * ((iu % n_u) / n_u)
            ct, st = cos(th), sin(th)
            x = rx0 * cp * ct
            y = cy0 + ry0 * cp * st
            z = cz0 + rz0 * sp

            af = atan2(ct, -st)
            cheek = exp(-(((abs(af) - 0.95) / 0.36) ** 2)) * exp(-(((sp + 0.25) / 0.35) ** 2))
            x += math.copysign(0.016 * cheek, x)

            if st < -0.1:
                muzzle = exp(-((af / 0.48) ** 2)) * exp(-(((sp + 0.24) / 0.32) ** 2))
                y -= 0.036 * muzzle
                z -= 0.008 * muzzle
                brow = exp(-((af / 0.72) ** 2)) * exp(-(((sp - 0.28) / 0.16) ** 2))
                y -= 0.008 * brow
                for side in (-1.0, 1.0):
                    sock = exp(-(((af - side * 0.48) / 0.22) ** 2) - (((sp - 0.04) / 0.18) ** 2))
                    y += 0.010 * sock

            vi = len(cb.verts)
            cb.verts.append((x, y, z))
            cb.uvs.append((iu / n_u, v * 0.6))
            cb._w(vi, "Head")

    for iv in range(n_v):
        r0 = first + iv * stride_u
        r1 = first + (iv + 1) * stride_u
        for iu in range(n_u):
            cb.faces.append((r0 + iu, r0 + iu + 1, r1 + iu + 1, r1 + iu))
            cb.fmats.append(mi)

    # Cream whisker pads, chin & pink nose leather
    for side in (-1.0, 1.0):
        cb.sphere("CatCream", "Head", side * 0.023, -0.354, 0.286, 0.024, 0.021, 0.018, segs=14, rings=8)
    cb.sphere("CatCream", "Head", 0.0, -0.346, 0.268, 0.024, 0.022, 0.014, segs=12, rings=8)
    cb.sphere("CatNose", "Head", 0.0, -0.374, 0.300, 0.014, 0.010, 0.010, segs=12, rings=8)

    # Expressive almond amber-green feline eyes with dark eyeliner & vertical slit pupils
    for side in (-1.0, 1.0):
        ex = side * 0.038
        ey = -0.326
        ez = 0.328
        # Dark eye liner rim
        cb.sphere("CatDark", "Head", ex, ey + 0.002, ez, 0.022, 0.014, 0.019, segs=14, rings=8, rot_z=side * 0.25)
        # Luminous amber-green iris
        cb.sphere("CatEye", "Head", ex, ey - 0.004, ez, 0.0185, 0.013, 0.0175, segs=14, rings=8, rot_z=side * 0.25)
        # Vertical feline slit pupil
        cb.sphere("CatPupil", "Head", ex * 1.01, ey - 0.014, ez, 0.0052, 0.0045, 0.014, segs=10, rings=6, rot_z=side * 0.15)
        # Glossy corneal catchlight dot
        cb.sphere("CatCream", "Head", ex - side * 0.006, ey - 0.0165, ez + 0.006, 0.0032, 0.0022, 0.0032, segs=8, rings=4)

        # Sculpted triangular cat ears (outer fur shell + recessed pink inner ear)
        ear_rings = [
            (0.365, side * 0.056, -0.250, 0.032, 0.024, "Head"),
            (0.398, side * 0.068, -0.252, 0.025, 0.019, "Head"),
            (0.432, side * 0.078, -0.256, 0.015, 0.012, "Head"),
            (0.456, side * 0.084, -0.258, 0.005, 0.005, "Head"),
        ]
        cb.loft_z("CatTabby", ear_rings, n=14, close_caps=True)
        inner_ear = [
            (0.372, side * 0.056, -0.264, 0.020, 0.010, "Head"),
            (0.402, side * 0.067, -0.264, 0.014, 0.008, "Head"),
            (0.434, side * 0.076, -0.265, 0.006, 0.004, "Head"),
        ]
        cb.loft_z("CatPink", inner_ear, n=12, close_caps=True)

        # Delicate curving feline whiskers (3 per cheek)
        for wi, (dz, tilt) in enumerate([(-0.006, -0.14), (0.0, 0.0), (0.006, 0.14)]):
            cb.sphere(
                "CatCream", "Head",
                side * 0.068, -0.354 - wi * 0.002, 0.285 + dz,
                0.048, 0.0018, 0.0018,
                segs=8, rings=4, rot_y=side * tilt, rot_z=-side * 0.18,
            )


def export_cat(path):
    original = bpy.context.window.scene
    scene = bpy.data.scenes.new("KucingOyen")
    bpy.context.window.scene = scene

    arm = bpy.data.armatures.new("OyenRig")
    created_mats = []
    imgs = {}
    try:
        rig = bpy.data.objects.new("OyenArmature", arm)
        scene.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        rig.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")

        bones = {
            "Body":  ((0.0, 0.04, 0.21), (0.0, -0.16, 0.23), None),
            "Head":  ((0.0, -0.18, 0.26), (0.0, -0.28, 0.34), "Body"),
            "Tail1": ((0.0, 0.22, 0.23), (0.0, 0.30, 0.31), "Body"),
            "Tail2": ((0.0, 0.30, 0.31), (0.0, 0.36, 0.42), "Tail1"),
            "Tail3": ((0.0, 0.36, 0.42), (0.0, 0.34, 0.52), "Tail2"),
            "LegFL": ((-0.056, -0.135, 0.18), (-0.056, -0.145, 0.02), "Body"),
            "LegFR": ((0.056, -0.135, 0.18), (0.056, -0.145, 0.02), "Body"),
            "LegBL": ((-0.062, 0.140, 0.19), (-0.062, 0.155, 0.02), "Body"),
            "LegBR": ((0.062, 0.140, 0.19), (0.062, 0.155, 0.02), "Body"),
        }
        for bname, (h, t, parent) in bones.items():
            eb = arm.edit_bones.new(bname)
            eb.head, eb.tail = h, t
            if parent:
                eb.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")

        imgs = make_cat_textures()
        mats = [
            make_mat("CatTabby", roughness=0.88, imgs=imgs, use_tabby=True),
            make_mat("CatCream", (0.93, 0.80, 0.60), roughness=0.88, imgs=imgs),
            make_mat("CatPink", (0.82, 0.30, 0.26), roughness=0.65),
            make_mat("CatNose", (0.76, 0.22, 0.20), roughness=0.38, clearcoat=0.4),
            make_mat("CatEye", (0.28, 0.56, 0.10), roughness=0.08, clearcoat=1.0),
            make_mat("CatPupil", (0.02, 0.02, 0.02), roughness=0.04, clearcoat=1.0),
            make_mat("CatDark", (0.14, 0.04, 0.01), roughness=0.75),
            make_mat("CatCollar", (0.68, 0.06, 0.05), roughness=0.52),
            make_mat("CatBell", (0.90, 0.68, 0.16), roughness=0.22, metallic=0.92),
        ]
        created_mats.extend(mats)

        cb = CatBuilder(mats)

        # 1. Organic Feline Body Spine (rump -> haunches -> tucked waist -> ribcage -> chest -> neck)
        body_frames = [
            (0.0,  0.235, 0.205, -1.0,  0.05, 0.042, 0.040, "Body"),
            (0.0,  0.205, 0.215, -1.0,  0.04, 0.082, 0.078, "Body"),  # haunches
            (0.0,  0.140, 0.222, -1.0,  0.02, 0.095, 0.092, "Body"),  # rear flank
            (0.0,  0.045, 0.216, -1.0, -0.02, 0.086, 0.088, "Body"),  # supple waist
            (0.0, -0.055, 0.214, -1.0,  0.02, 0.092, 0.095, "Body"),  # ribcage
            (0.0, -0.145, 0.222, -1.0,  0.22, 0.086, 0.092, "Body"),  # shoulders / brisket
            (0.0, -0.195, 0.252, -0.75, 0.65, 0.062, 0.066, {"Body": 0.6, "Head": 0.4}),  # neck base
            (0.0, -0.230, 0.285, -0.65, 0.76, 0.054, 0.056, {"Body": 0.2, "Head": 0.8}),  # upper neck
        ]
        cb.tube_along_spine("CatTabby", body_frames, n=26, close_caps=True, v_scale=1.2)

        # Soft white/cream chest bib fluff
        cb.sphere("CatCream", "Body", 0.0, -0.195, 0.202, 0.056, 0.046, 0.064, segs=16, rings=10)

        # Iconic red kampung collar + shiny gold bell!
        collar_frames = [
            (0.0, -0.186, 0.246, -0.72, 0.69, 0.064, 0.067, {"Body": 0.55, "Head": 0.45}),
            (0.0, -0.204, 0.264, -0.72, 0.69, 0.062, 0.065, {"Body": 0.45, "Head": 0.55}),
        ]
        cb.tube_along_spine("CatCollar", collar_frames, n=22, close_caps=False)
        cb.sphere("CatBell", {"Body": 0.5, "Head": 0.5}, 0.0, -0.236, 0.204, 0.018, 0.018, 0.018, segs=14, rings=8)

        # 2. Sculpted Feline Head
        build_cat_head(cb)

        # 3. Four Anatomically Sculpted Feline Legs with Cream Socks & Multi-Toed Paws
        for side, sfx in [(-1.0, "L"), (1.0, "R")]:
            # Front leg (slender graceful forearm + white paw)
            fl = "LegF" + sfx
            fl_rings = [
                (0.022, side * 0.054, -0.150, 0.024, 0.026, fl),
                (0.065, side * 0.055, -0.145, 0.025, 0.026, fl),
                (0.125, side * 0.056, -0.138, 0.030, 0.032, fl),
                (0.185, side * 0.058, -0.132, 0.038, 0.042, {fl: 0.7, "Body": 0.3}),
                (0.225, side * 0.056, -0.135, 0.040, 0.044, {fl: 0.3, "Body": 0.7}),
            ]
            cb.loft_z("CatTabby", fl_rings, n=16, close_caps=True)
            # Cream front sock & sculpted rounded paw with toe puffs
            cb.sphere("CatCream", fl, side * 0.054, -0.160, 0.020, 0.028, 0.034, 0.020, segs=14, rings=8)
            for ti in (-1, 0, 1):
                cb.sphere("CatCream", fl, side * 0.054 + ti * 0.012, -0.184, 0.014, 0.010, 0.014, 0.012, segs=8, rings=6)

            # Hind leg (muscular curved thigh -> backward hock -> slender ankle -> cream paw)
            bl = "LegB" + sfx
            bl_rings = [
                (0.022, side * 0.060, 0.148, 0.024, 0.027, bl),
                (0.075, side * 0.062, 0.168, 0.026, 0.030, bl),  # hock bend
                (0.135, side * 0.065, 0.156, 0.038, 0.045, bl),  # lower thigh
                (0.195, side * 0.066, 0.142, 0.048, 0.058, {bl: 0.7, "Body": 0.3}),  # muscular haunch
                (0.235, side * 0.058, 0.145, 0.044, 0.052, {bl: 0.25, "Body": 0.75}),
            ]
            cb.loft_z("CatTabby", bl_rings, n=16, close_caps=True)
            cb.sphere("CatCream", bl, side * 0.060, 0.134, 0.020, 0.028, 0.036, 0.020, segs=14, rings=8)
            for ti in (-1, 0, 1):
                cb.sphere("CatCream", bl, side * 0.060 + ti * 0.012, 0.108, 0.014, 0.010, 0.014, 0.012, segs=8, rings=6)

        # 4. Graceful Smooth S-Curved Tapered Feline Tail (with 3-bone smooth blend & cream tip!)
        tail_pts = []
        n_seg = 14
        for i in range(n_seg):
            u = i / (n_seg - 1)
            # Elegant question-mark upright happy cat tail
            tx = 0.018 * sin(u * pi * 1.4)
            ty = 0.225 + 0.145 * sin(u * pi * 0.68) - 0.035 * (u ** 2)
            tz = 0.232 + 0.300 * u + 0.025 * sin(u * pi)
            rad = 0.030 * (1.0 - 0.42 * u) + 0.005 * sin(u * pi)
            if u < 0.35:
                w = {"Body": max(0.0, 1.0 - u / 0.25), "Tail1": min(1.0, u / 0.25)}
            elif u < 0.70:
                t = (u - 0.35) / 0.35
                w = {"Tail1": 1.0 - t, "Tail2": t}
            else:
                t = (u - 0.70) / 0.30
                w = {"Tail2": 1.0 - t, "Tail3": t}
            tail_pts.append((tx, ty, tz, rad, w))

        tail_frames = []
        for i, (tx, ty, tz, rad, w) in enumerate(tail_pts):
            p0 = tail_pts[max(0, i - 1)]
            p1 = tail_pts[min(n_seg - 1, i + 1)]
            tail_frames.append((tx, ty, tz, p1[1] - p0[1], p1[2] - p0[2], rad, rad, w))

        cb.tube_along_spine("CatTabby", tail_frames, n=16, close_caps=True, v_scale=1.1, tip_mat="CatCream", tip_rings=3)

        # Finalize mesh
        mesh = bpy.data.meshes.new("OyenMesh")
        mesh.from_pydata(cb.verts, [], cb.faces)
        for m in mats:
            mesh.materials.append(m)
        for poly, mi in zip(mesh.polygons, cb.fmats):
            poly.material_index = mi
            poly.use_smooth = True

        uv_layer = mesh.uv_layers.new(name="UVMap")
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                uv_layer.data[li].uv = cb.uvs[mesh.loops[li].vertex_index]

        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()

        obj = bpy.data.objects.new("Oyen", mesh)
        scene.collection.objects.link(obj)
        for bname, vd in cb.weights.items():
            vg = obj.vertex_groups.new(name=bname)
            for vi, w in vd.items():
                vg.add([vi], w, "REPLACE")
        obj.parent = rig
        obj.modifiers.new("Armature", "ARMATURE").object = rig

        bpy.ops.export_scene.gltf(
            filepath=str(path),
            use_active_scene=True,
            export_format="GLB",
            export_image_format="JPEG",
            export_image_quality=84,
        )
        print(f"Exported {path} ({path.stat().st_size // 1024} KB, {len(mesh.polygons)} polys)")
    finally:
        bpy.context.window.scene = original
        for ob in list(scene.objects):
            data = ob.data
            bpy.data.objects.remove(ob, do_unlink=True)
            if isinstance(data, bpy.types.Mesh):
                bpy.data.meshes.remove(data)
        bpy.data.armatures.remove(arm)
        bpy.data.scenes.remove(scene)
        for m in created_mats:
            bpy.data.materials.remove(m)
        for im in imgs.values():
            bpy.data.images.remove(im)


if __name__ == "__main__":
    export_cat(Path(__file__).resolve().parents[1] / "src/Game/wwwroot/oyen.glb")
