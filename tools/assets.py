"""Build realistic Indonesian hero vehicle & prop GLBs: vespa.glb, angkot.glb, perahu.glb, gerobak.glb."""
import bpy
import bmesh
import math
import tempfile
from math import sin, cos, pi, copysign
from pathlib import Path
import numpy as np

OUT_DIR = Path(__file__).resolve().parents[1] / "src/Game/wwwroot"


def srgb_lin(hex_col):
    r = ((hex_col >> 16) & 255) / 255.0
    g = ((hex_col >> 8) & 255) / 255.0
    b = (hex_col & 255) / 255.0
    return (r ** 2.2, g ** 2.2, b ** 2.2, 1.0)


def make_shared_textures():
    """Create crisp tileable PBR maps (wood grain, metal brushed, rubber tread, canvas cloth)."""
    tmp = Path(tempfile.mkdtemp(prefix="ngegembel_hero_"))
    imgs = {}

    def save_load(name, arr, non_color=True):
        if name in bpy.data.images and bpy.data.images[name].users == 0:
            bpy.data.images.remove(bpy.data.images[name])
        h, w, _ = arr.shape
        raw = bpy.data.images.new(name + "_t", width=w, height=h, alpha=False)
        raw.pixels.foreach_set(np.clip(arr, 0.0, 1.0).astype(np.float32).ravel())
        raw.update()
        p = tmp / f"{name}.png"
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

    def to_nor(h, strength=1.5):
        gx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5
        gy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5
        nx, ny, nz = -gx * strength, -gy * strength, np.ones_like(h)
        n = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
        out = np.ones((h.shape[0], h.shape[1], 4), dtype=np.float32)
        out[..., 0] = (nx / n) * 0.5 + 0.5
        out[..., 1] = (ny / n) * 0.5 + 0.5
        out[..., 2] = (nz / n) * 0.5 + 0.5
        return out

    def to_orm(r, m=0.0):
        out = np.ones((r.shape[0], r.shape[1], 4), dtype=np.float32)
        out[..., 0] = 1.0
        out[..., 1] = np.clip(r, 0.05, 1.0)
        out[..., 2] = m
        return out

    rng = np.random.default_rng(108)
    N = 256
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N

    # Wood plank grain
    grain = np.sin(x * 2 * pi * 22.0 + 2.0 * np.sin(y * 2 * pi * 3.0)) * 0.4 + np.sin(x * 2 * pi * 68.0) * 0.2
    plank_seam = np.exp(-(((x * 4.0) % 1.0) / 0.03) ** 2) * 0.8
    wood_h = 0.5 + 0.25 * grain - plank_seam + 0.05 * rng.normal(0, 1, (N, N))
    save_load("WoodNor", to_nor(wood_h, 2.0))
    save_load("WoodORM", to_orm(0.68 + 0.14 * grain + 0.15 * plank_seam, 0.0))

    # Canvas cloth weave
    cv = np.sin(x * 2 * pi * 48.0) * np.cos(y * 2 * pi * 48.0)
    fold = np.sin(y * 2 * pi * 4.0) * 0.25
    canvas_h = 0.5 + 0.18 * cv + fold + 0.04 * rng.normal(0, 1, (N, N))
    save_load("CanvasNor", to_nor(canvas_h, 1.5))
    save_load("CanvasORM", to_orm(0.86 + 0.07 * cv, 0.0))

    # Rubber tread
    tread = np.sin(y * 2 * pi * 28.0 + 1.2 * np.abs(x - 0.5) * 2 * pi * 4.0)
    save_load("RubberNor", to_nor(0.5 + 0.35 * tread, 2.5))
    save_load("RubberORM", to_orm(0.80 + 0.08 * tread, 0.0))

    try:
        tmp.rmdir()
    except OSError:
        pass
    return imgs


def make_mat(name, hex_col, rough=0.5, metal=0.0, coat=0.0, alpha=1.0, emit_hex=None, emit_str=0.0, imgs=None, tex=None, nor_s=0.4, uv_s=3.0):
    if name in bpy.data.materials and bpy.data.materials[name].users == 0:
        bpy.data.materials.remove(bpy.data.materials[name])
    m = bpy.data.materials.new(name)
    m.name = name
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = srgb_lin(hex_col)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.06
    if alpha < 0.99:
        bsdf.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND" if hasattr(m, "blend_method") else "OPAQUE"
    if emit_hex is not None and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = srgb_lin(emit_hex)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    if imgs and tex:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (uv_s, uv_s, uv_s)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
        if tex + "ORM" in imgs:
            to = nt.nodes.new("ShaderNodeTexImage")
            to.image = imgs[tex + "ORM"]
            sep = nt.nodes.new("ShaderNodeSeparateColor")
            nt.links.new(mp.outputs["Vector"], to.inputs["Vector"])
            nt.links.new(to.outputs["Color"], sep.inputs["Color"])
            nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
            nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        if tex + "Nor" in imgs:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = imgs[tex + "Nor"]
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = nor_s
            nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
            nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


class PartBuilder:
    """Fast procedural solid/loft/bevel/torus mesh builder with clean smooth normals & UV."""

    def __init__(self, name, mats):
        self.name = name
        self.mats = mats
        self.mi = {m.name.split(".")[0]: i for i, m in enumerate(mats)}
        self.verts = []
        self.uvs = []
        self.faces = []
        self.fmats = []

    def _xf(self, x, y, z, cx, cy, cz, rx=0.0, ry=0.0, rz=0.0):
        if rx:
            c, s = cos(rx), sin(rx)
            y, z = y * c - z * s, y * s + z * c
        if ry:
            c, s = cos(ry), sin(ry)
            x, z = x * c + z * s, -x * s + z * c
        if rz:
            c, s = cos(rz), sin(rz)
            x, y = x * c - y * s, x * s + y * c
        return cx + x, cy + y, cz + z

    def rbox(self, mat, cx, cy, cz, sx, sy, sz, rx=0.0, ry=0.0, rz=0.0, p=0.28, segs=16):
        """Beveled box with half-extents sx, sy, sz."""
        mi = self.mi[mat]
        lvls = [(-1.0, 0.78), (-0.90, 0.96), (-0.65, 1.0), (0.65, 1.0), (0.90, 0.96), (1.0, 0.78)]
        stride = segs + 1
        first = len(self.verts)
        for li, (zf, rf) in enumerate(lvls):
            for j in range(stride):
                a = 2.0 * pi * (j % segs) / segs
                lx = sx * rf * copysign(abs(cos(a)) ** p, cos(a))
                ly = sy * rf * copysign(abs(sin(a)) ** p, sin(a))
                lz = sz * zf
                self.verts.append(self._xf(lx, ly, lz, cx, cy, cz, rx, ry, rz))
                self.uvs.append((j / segs, li / (len(lvls) - 1)))
        for li in range(len(lvls) - 1):
            r0, r1 = first + li * stride, first + (li + 1) * stride
            for j in range(segs):
                self.faces.append((r0 + j, r0 + j + 1, r1 + j + 1, r1 + j))
                self.fmats.append(mi)
        cb = len(self.verts)
        self.verts.append(self._xf(0, 0, -sz, cx, cy, cz, rx, ry, rz))
        self.uvs.append((0.5, 0.0))
        for j in range(segs):
            self.faces.append((cb, first + j + 1, first + j))
            self.fmats.append(mi)
        ct = len(self.verts)
        self.verts.append(self._xf(0, 0, sz, cx, cy, cz, rx, ry, rz))
        self.uvs.append((0.5, 1.0))
        last = first + (len(lvls) - 1) * stride
        for j in range(segs):
            self.faces.append((ct, last + j, last + j + 1))
            self.fmats.append(mi)

    def cyl(self, mat, cx, cy, cz, r1, r2, h, segs=20, rx=0.0, ry=0.0, rz=0.0, cap=True):
        """Cylinder centered at (cx,cy,cz) along local Z of total height h."""
        mi = self.mi[mat]
        stride = segs + 1
        first = len(self.verts)
        for li, (z, r) in enumerate([(-h * 0.5, r1), (h * 0.5, r2)]):
            for j in range(stride):
                a = 2.0 * pi * (j % segs) / segs
                self.verts.append(self._xf(r * cos(a), r * sin(a), z, cx, cy, cz, rx, ry, rz))
                self.uvs.append((j / segs, float(li)))
        for j in range(segs):
            self.faces.append((first + j, first + j + 1, first + stride + j + 1, first + stride + j))
            self.fmats.append(mi)
        if cap:
            c0 = len(self.verts)
            self.verts.append(self._xf(0, 0, -h * 0.5, cx, cy, cz, rx, ry, rz))
            self.uvs.append((0.5, 0.0))
            for j in range(segs):
                self.faces.append((c0, first + j + 1, first + j))
                self.fmats.append(mi)
            c1 = len(self.verts)
            self.verts.append(self._xf(0, 0, h * 0.5, cx, cy, cz, rx, ry, rz))
            self.uvs.append((0.5, 1.0))
            for j in range(segs):
                self.faces.append((c1, first + stride + j, first + stride + j + 1))
                self.fmats.append(mi)

    def torus(self, mat, cx, cy, cz, R, r, segs_u=28, segs_v=14, rx=0.0, ry=0.0, rz=0.0):
        """Torus in local XY plane (hole along Z), rotatable via rx,ry,rz."""
        mi = self.mi[mat]
        su, sv = segs_u + 1, segs_v + 1
        first = len(self.verts)
        for iu in range(su):
            u = 2.0 * pi * (iu % segs_u) / segs_u
            cu, su_v = cos(u), sin(u)
            for iv in range(sv):
                v = 2.0 * pi * (iv % segs_v) / segs_v
                cv, sv_v = cos(v), sin(v)
                lx = (R + r * cv) * cu
                ly = (R + r * cv) * su_v
                lz = r * sv_v
                self.verts.append(self._xf(lx, ly, lz, cx, cy, cz, rx, ry, rz))
                self.uvs.append((iu / segs_u, iv / segs_v))
        for iu in range(segs_u):
            for iv in range(segs_v):
                a = first + iu * sv + iv
                b = first + (iu + 1) * sv + iv
                self.faces.append((a, b, b + 1, a + 1))
                self.fmats.append(mi)

    def sphere(self, mat, cx, cy, cz, sx, sy, sz, segs=18, rings=10, rx=0.0, ry=0.0, rz=0.0):
        mi = self.mi[mat]
        stride = segs + 1
        first = len(self.verts)
        for ri in range(rings + 1):
            phi = -pi * 0.5 + pi * (ri / rings)
            cp, sp = cos(phi), sin(phi)
            for j in range(stride):
                th = 2.0 * pi * (j % segs) / segs
                self.verts.append(self._xf(sx * cp * cos(th), sy * cp * sin(th), sz * sp, cx, cy, cz, rx, ry, rz))
                self.uvs.append((j / segs, ri / rings))
        for ri in range(rings):
            r0, r1 = first + ri * stride, first + (ri + 1) * stride
            for j in range(segs):
                self.faces.append((r0 + j, r0 + j + 1, r1 + j + 1, r1 + j))
                self.fmats.append(mi)

    def build(self, scene, parent=None, loc=(0.0, 0.0, 0.0)):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        for m in self.mats:
            mesh.materials.append(m)
        for poly, mi in zip(mesh.polygons, self.fmats):
            poly.material_index = mi
            poly.use_smooth = True
        uv = mesh.uv_layers.new(name="UVMap")
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                uv.data[li].uv = self.uvs[mesh.loops[li].vertex_index]
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(self.name, mesh)
        obj.location = loc
        scene.collection.objects.link(obj)
        if parent:
            obj.parent = parent
        return obj


def export_scene_glb(scene, filename):
    p = OUT_DIR / filename
    bpy.ops.export_scene.gltf(
        filepath=str(p),
        use_active_scene=True,
        export_format="GLB",
        export_image_format="JPEG",
        export_image_quality=82,
    )
    print(f"Exported {p.name} ({p.stat().st_size // 1024} KB)")


def cleanup_scene(scene, original, mats, imgs):
    bpy.context.window.scene = original
    for o in list(scene.objects):
        d = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if isinstance(d, bpy.types.Mesh):
            bpy.data.meshes.remove(d)
    bpy.data.scenes.remove(scene)
    for m in mats:
        if m.name in bpy.data.materials:
            bpy.data.materials.remove(m)
    for im in imgs.values():
        if im.name in bpy.data.images:
            bpy.data.images.remove(im)


# =====================================================================
# 1. CLASSIC INDONESIAN VESPA SCOOTER (vespa.glb)
# =====================================================================
def build_vespa():
    orig = bpy.context.window.scene
    sc = bpy.data.scenes.new("BuildVespa")
    bpy.context.window.scene = sc
    imgs = make_shared_textures()
    mats = [
        make_mat("VespaPaint", 0x168d7a, rough=0.22, metal=0.28, coat=0.95),
        make_mat("VespaChrome", 0xdce2e6, rough=0.14, metal=0.96),
        make_mat("VespaDarkMetal", 0x35393e, rough=0.45, metal=0.72),
        make_mat("VespaRubber", 0x1e2022, rough=0.84, imgs=imgs, tex="Rubber", nor_s=0.55, uv_s=4.0),
        make_mat("VespaLeather", 0x522d1b, rough=0.52, imgs=imgs, tex="Wood", nor_s=0.22, uv_s=5.0),
        make_mat("VespaCream", 0xeae0c8, rough=0.42),
        make_mat("VespaHeadlight", 0xfff5d4, rough=0.10, coat=1.0, emit_hex=0xffe8a3, emit_str=1.6),
        make_mat("VespaTaillight", 0xd1261a, rough=0.16, coat=0.8, emit_hex=0xe02818, emit_str=0.8),
        make_mat("VespaPlate", 0x15181c, rough=0.55),
    ]
    try:
        root = bpy.data.objects.new("VespaRoot", None)
        sc.collection.objects.link(root)

        # Facing -Y in Blender (+Z in Three.js)
        pb = PartBuilder("VespaBody", mats)

        # Sculpted monocoque leg shield (sayap depan) with curved front apron
        pb.rbox("VespaPaint", 0.0, -0.44, 0.62, 0.255, 0.048, 0.34, rx=-0.22, p=0.42, segs=20)
        # Chrome edge trim beading around leg shield
        pb.rbox("VespaChrome", 0.0, -0.442, 0.62, 0.264, 0.036, 0.348, rx=-0.22, p=0.42, segs=20)
        # Iconic Vespa nose horn-cast (dasi hidung) + chrome louvers
        pb.rbox("VespaPaint", 0.0, -0.495, 0.72, 0.072, 0.045, 0.165, rx=-0.22, p=0.55, segs=14)
        for k in range(3):
            pb.rbox("VespaChrome", 0.0, -0.532 + k * 0.008, 0.63 + k * 0.032, 0.046, 0.008, 0.008, p=0.4, segs=8)
        # Ribbed steel floorboard + center spine tunnel + rubber foot strips
        pb.rbox("VespaPaint", 0.0, -0.02, 0.26, 0.245, 0.36, 0.028, p=0.35, segs=18)
        pb.rbox("VespaPaint", 0.0, 0.00, 0.31, 0.075, 0.36, 0.045, p=0.5, segs=14)
        for sx in (-0.17, -0.11, 0.11, 0.17):
            pb.rbox("VespaRubber", sx, -0.03, 0.292, 0.015, 0.31, 0.008, p=0.4, segs=8)

        # Rear monocoque frame + iconic teardrop side cowls (tepong)
        pb.rbox("VespaPaint", 0.0, 0.44, 0.56, 0.185, 0.38, 0.20, rx=-0.10, p=0.55, segs=20)
        for side in (-1.0, 1.0):
            # Sculpted teardrop side cowl
            pb.sphere("VespaPaint", side * 0.195, 0.45, 0.52, 0.135, 0.40, 0.215, segs=22, rings=14, rx=-0.12, rz=-side * 0.08)
            # Chrome side trim molding + cooling vents
            pb.rbox("VespaChrome", side * 0.315, 0.42, 0.53, 0.012, 0.26, 0.012, rx=-0.12, p=0.5, segs=10)
            for vi in range(4):
                pb.rbox("VespaDarkMetal", side * 0.285, 0.28 + vi * 0.035, 0.48 - vi * 0.006, 0.025, 0.008, 0.045, rx=-0.15, p=0.4, segs=8)

        # Curved front mudguard (spakbor depan) + leading-link fork + shock spring
        pb.sphere("VespaPaint", 0.0, -0.61, 0.46, 0.115, 0.27, 0.105, segs=20, rings=12, rx=0.22)
        pb.rbox("VespaChrome", 0.0, -0.67, 0.555, 0.018, 0.08, 0.014, rx=0.18, p=0.5, segs=10)  # fender crest
        pb.cyl("VespaChrome", 0.0, -0.49, 0.62, 0.026, 0.026, 0.68, segs=14, rx=-0.28)
        pb.cyl("VespaDarkMetal", 0.065, -0.58, 0.38, 0.024, 0.024, 0.22, segs=12, rx=-0.18)

        # Dual stitched leather saddle (jok) + passenger strap + rear chrome luggage rack
        pb.rbox("VespaLeather", 0.0, 0.28, 0.79, 0.165, 0.35, 0.072, rx=-0.04, p=0.55, segs=20)
        pb.rbox("VespaCream", 0.0, 0.28, 0.795, 0.172, 0.352, 0.010, rx=-0.04, p=0.55, segs=18)  # white seat piping
        pb.rbox("VespaLeather", 0.0, 0.32, 0.865, 0.172, 0.024, 0.014, p=0.4, segs=10)  # grab strap
        # Rear chrome rack
        pb.rbox("VespaChrome", 0.0, 0.75, 0.74, 0.145, 0.13, 0.014, p=0.4, segs=12)
        for side in (-1.0, 1.0):
            pb.cyl("VespaChrome", side * 0.13, 0.70, 0.66, 0.009, 0.009, 0.22, segs=8, rx=0.45)

        # Steering head cowl (stang) + round headlight + speedometer + levers + twin chrome mirrors
        pb.sphere("VespaPaint", 0.0, -0.37, 1.05, 0.125, 0.125, 0.075, segs=18, rings=10)
        pb.cyl("VespaChrome", 0.0, -0.47, 1.055, 0.088, 0.082, 0.045, segs=22, rx=pi * 0.5)
        pb.sphere("VespaHeadlight", 0.0, -0.49, 1.055, 0.074, 0.032, 0.074, segs=18, rings=10)
        pb.cyl("VespaCream", 0.0, -0.36, 1.122, 0.045, 0.045, 0.012, segs=16)  # speedometer
        # Handlebars + rubber grips + levers
        pb.cyl("VespaChrome", 0.0, -0.36, 1.05, 0.018, 0.018, 0.74, segs=12, ry=pi * 0.5)
        for side in (-1.0, 1.0):
            pb.cyl("VespaRubber", side * 0.32, -0.36, 1.05, 0.024, 0.024, 0.13, segs=12, ry=pi * 0.5)
            pb.rbox("VespaChrome", side * 0.30, -0.405, 1.045, 0.058, 0.008, 0.010, rz=side * 0.14, p=0.4, segs=8)
            # Mirror stem + round chrome mirror
            pb.cyl("VespaChrome", side * 0.24, -0.36, 1.17, 0.008, 0.008, 0.22, segs=8, ry=-side * 0.25)
            pb.cyl("VespaChrome", side * 0.28, -0.36, 1.29, 0.056, 0.056, 0.018, segs=18, rx=pi * 0.5)

        # Taillight + Indonesian plate + exhaust pipe (knalpot batuk!)
        pb.rbox("VespaChrome", 0.0, 0.85, 0.58, 0.052, 0.035, 0.068, rx=-0.15, p=0.45, segs=12)
        pb.rbox("VespaTaillight", 0.0, 0.875, 0.58, 0.042, 0.025, 0.052, rx=-0.15, p=0.45, segs=12)
        pb.rbox("VespaPlate", 0.0, 0.865, 0.44, 0.115, 0.010, 0.055, rx=-0.14, p=0.25, segs=10)
        pb.rbox("VespaCream", 0.0, 0.872, 0.445, 0.092, 0.006, 0.016, rx=-0.14, p=0.2, segs=8)
        # Side exhaust muffler + tailpipe
        pb.cyl("VespaDarkMetal", 0.14, 0.48, 0.22, 0.052, 0.048, 0.34, segs=14, rx=pi * 0.5)
        pb.cyl("VespaChrome", 0.16, 0.72, 0.22, 0.022, 0.022, 0.22, segs=12, rx=pi * 0.52)

        pb.build(sc, parent=root)

        # Separate spinning wheel objects centered at axle!
        for wname, wy in [("WheelFront", -0.62), ("WheelRear", 0.56)]:
            wb = PartBuilder(wname, mats)
            # Tire (torus rotated so axle is along X!)
            wb.torus("VespaRubber", 0.0, 0.0, 0.0, 0.195, 0.070, segs_u=28, segs_v=14, ry=pi * 0.5)
            # Whitewall accent ring
            wb.torus("VespaCream", 0.0, 0.0, 0.0, 0.155, 0.058, segs_u=24, segs_v=10, ry=pi * 0.5)
            # Stamped steel dish rim + hubcap
            wb.cyl("VespaChrome", 0.0, 0.0, 0.0, 0.135, 0.135, 0.105, segs=22, ry=pi * 0.5)
            wb.cyl("VespaDarkMetal", 0.0, 0.0, 0.0, 0.068, 0.068, 0.132, segs=16, ry=pi * 0.5)
            wb.build(sc, parent=root, loc=(0.0, wy, 0.265))

        export_scene_glb(sc, "vespa.glb")
    finally:
        cleanup_scene(sc, orig, mats, imgs)


# =====================================================================
# 2. INDONESIAN ANGKOT MINIBUS (angkot.glb)
# =====================================================================
def build_angkot():
    orig = bpy.context.window.scene
    sc = bpy.data.scenes.new("BuildAngkot")
    bpy.context.window.scene = sc
    imgs = make_shared_textures()
    mats = [
        make_mat("AngkotBody", 0x1a9687, rough=0.28, metal=0.22, coat=0.85),
        make_mat("AngkotRoof", 0xf2bf30, rough=0.35, coat=0.6),
        make_mat("AngkotStripe", 0xf5f0e2, rough=0.45),
        make_mat("AngkotGlass", 0x162b38, rough=0.08, metal=0.15, coat=1.0),
        make_mat("AngkotBumper", 0x22262b, rough=0.68, metal=0.25),
        make_mat("AngkotChrome", 0xdce2e6, rough=0.16, metal=0.94),
        make_mat("AngkotRubber", 0x1d2023, rough=0.86, imgs=imgs, tex="Rubber", nor_s=0.55, uv_s=4.0),
        make_mat("AngkotLamp", 0xfff3cc, rough=0.12, emit_hex=0xffe599, emit_str=1.2),
        make_mat("AngkotAmber", 0xe87d14, rough=0.22, emit_hex=0xf08518, emit_str=0.4),
        make_mat("AngkotTail", 0xc82218, rough=0.20, emit_hex=0xd8251a, emit_str=0.6),
        make_mat("AngkotWood", 0x6b3e24, rough=0.72, imgs=imgs, tex="Wood", nor_s=0.4, uv_s=3.0),
    ]
    try:
        pb = PartBuilder("Angkot", mats)
        # Facing -Y in Blender (+Z in Three.js), length 3.8m, width 1.62m, height 1.92m
        # Lower van chassis body (skirt to beltline)
        pb.rbox("AngkotBody", 0.0, 0.04, 0.68, 0.79, 1.82, 0.40, p=0.22, segs=20)
        # Sloped front nose hood/grille area
        pb.rbox("AngkotBody", 0.0, -1.78, 0.72, 0.77, 0.14, 0.36, rx=-0.10, p=0.28, segs=18)
        # Crisp white waist livery stripe wrapping sides & front
        pb.rbox("AngkotStripe", 0.0, 0.02, 0.94, 0.802, 1.84, 0.055, p=0.2, segs=18)

        # Upper cabin greenhouse (dark tinted glass core + structural body pillars)
        pb.rbox("AngkotGlass", 0.0, 0.10, 1.38, 0.735, 1.68, 0.32, p=0.22, segs=18)
        # Sloped front windshield glass
        pb.rbox("AngkotGlass", 0.0, -1.56, 1.38, 0.72, 0.12, 0.34, rx=-0.26, p=0.25, segs=16)
        # Body pillars (A, B, C, D pillars)
        for py_p, tilt in [(-1.54, -0.26), (-0.52, 0.0), (0.62, 0.0), (1.72, 0.0)]:
            for side in (-1.0, 1.0):
                pb.rbox("AngkotBody", side * 0.745, py_p, 1.38, 0.045, 0.075, 0.35, rx=tilt, p=0.3, segs=10)
        # Rear corner panels
        pb.rbox("AngkotBody", 0.0, 1.80, 1.38, 0.76, 0.06, 0.34, p=0.25, segs=14)
        pb.rbox("AngkotGlass", 0.0, 1.845, 1.38, 0.56, 0.03, 0.24, p=0.25, segs=12)

        # Iconic yellow Angkot roof + curved roof crown + drip rail
        pb.rbox("AngkotRoof", 0.0, 0.14, 1.76, 0.76, 1.66, 0.085, p=0.35, segs=20)
        pb.rbox("AngkotChrome", 0.0, 0.14, 1.69, 0.785, 1.69, 0.015, p=0.25, segs=16)
        # Roof destination sign box ("03")
        pb.rbox("AngkotStripe", 0.0, -1.54, 1.79, 0.34, 0.08, 0.065, rx=-0.12, p=0.3, segs=12)

        # Front radiator grille, dual rectangular headlights, turn signals, bumper & yellow plate
        pb.rbox("AngkotBumper", 0.0, -1.91, 0.74, 0.64, 0.04, 0.12, p=0.25, segs=12)
        for k in range(3):
            pb.rbox("AngkotChrome", 0.0, -1.935, 0.69 + k * 0.05, 0.40, 0.015, 0.010, p=0.3, segs=8)
        for side in (-1.0, 1.0):
            pb.rbox("AngkotLamp", side * 0.52, -1.925, 0.75, 0.12, 0.03, 0.085, p=0.25, segs=10)
            pb.rbox("AngkotAmber", side * 0.68, -1.915, 0.75, 0.055, 0.03, 0.080, p=0.25, segs=10)
            # Side wing mirrors
            pb.cyl("AngkotBumper", side * 0.84, -1.48, 1.24, 0.012, 0.012, 0.18, segs=8, ry=side * 0.6)
            pb.rbox("AngkotBumper", side * 0.90, -1.48, 1.32, 0.035, 0.045, 0.095, p=0.3, segs=10)
            # Rear taillights
            pb.rbox("AngkotTail", side * 0.62, 1.875, 0.68, 0.085, 0.03, 0.14, p=0.25, segs=10)
            pb.rbox("AngkotAmber", side * 0.62, 1.875, 0.82, 0.085, 0.03, 0.05, p=0.25, segs=10)
            # Sliding side door groove trim
            pb.rbox("AngkotBumper", side * 0.80, 0.20, 0.84, 0.012, 0.55, 0.016, p=0.3, segs=8)

        # Front & rear steel bumpers + Indonesian yellow commercial license plates
        pb.rbox("AngkotBumper", 0.0, -1.94, 0.36, 0.82, 0.095, 0.09, p=0.3, segs=14)
        pb.rbox("AngkotBumper", 0.0, 1.90, 0.36, 0.82, 0.085, 0.09, p=0.3, segs=14)
        pb.rbox("AngkotRoof", 0.0, -2.01, 0.38, 0.18, 0.012, 0.055, p=0.2, segs=8)
        pb.rbox("AngkotRoof", 0.0, 1.97, 0.44, 0.18, 0.012, 0.055, p=0.2, segs=8)

        # Four realistic tires + wheel wells + exposed steel dish rims (resting on Z = 0.0!)
        for side in (-1.0, 1.0):
            for wy in (-1.14, 1.12):
                # Recessed wheel well housing
                pb.cyl("AngkotBumper", side * 0.68, wy, 0.34, 0.36, 0.36, 0.14, segs=20, ry=pi * 0.5)
                # Rubber tire (outer radius ~0.31m -> center Z = 0.31)
                pb.torus("AngkotRubber", side * 0.76, wy, 0.31, 0.225, 0.085, segs_u=26, segs_v=12, ry=pi * 0.5)
                # Shiny steel dish rim & dark center hubcap clearly visible!
                pb.cyl("AngkotChrome", side * 0.785, wy, 0.31, 0.165, 0.165, 0.09, segs=20, ry=pi * 0.5)
                pb.cyl("AngkotBumper", side * 0.815, wy, 0.31, 0.062, 0.062, 0.05, segs=14, ry=pi * 0.5)

        # Exhaust pipe
        pb.cyl("AngkotChrome", -0.45, 1.88, 0.24, 0.032, 0.032, 0.35, segs=10, rx=pi * 0.5)

        pb.build(sc)
        export_scene_glb(sc, "angkot.glb")
    finally:
        cleanup_scene(sc, orig, mats, imgs)


# =====================================================================
# 3. INDONESIAN PERAHU JUKUNG / NELAYAN FISHING BOAT (perahu.glb)
# =====================================================================
def build_perahu():
    orig = bpy.context.window.scene
    sc = bpy.data.scenes.new("BuildPerahu")
    bpy.context.window.scene = sc
    imgs = make_shared_textures()
    mats = [
        make_mat("BoatHullRed", 0xc8432b, rough=0.66, imgs=imgs, tex="Wood", nor_s=0.45, uv_s=4.0),
        make_mat("BoatHullTeal", 0x1d7c74, rough=0.64, imgs=imgs, tex="Wood", nor_s=0.45, uv_s=4.0),
        make_mat("BoatWood", 0x7a4a2a, rough=0.72, imgs=imgs, tex="Wood", nor_s=0.50, uv_s=4.0),
        make_mat("BoatBamboo", 0xc7a356, rough=0.62, imgs=imgs, tex="Wood", nor_s=0.35, uv_s=5.0),
        make_mat("BoatSail", 0xf4ead2, rough=0.88, imgs=imgs, tex="Canvas", nor_s=0.48, uv_s=3.5),
        make_mat("BoatSailStripe", 0xbf3726, rough=0.88, imgs=imgs, tex="Canvas", nor_s=0.45, uv_s=3.5),
        make_mat("BoatRope", 0x9e7d4f, rough=0.90),
    ]
    try:
        pb = PartBuilder("Perahu", mats)

        # Sculpted double-ended hollow wooden canoe hull (length ~6.0m along Y, waterline at Z ~ 0.15)
        n_y = 22
        n_s = 14  # U-shaped cross-section from port gunwale -> keel -> starboard gunwale
        mi_red = pb.mi["BoatHullRed"]
        mi_teal = pb.mi["BoatHullTeal"]
        mi_wood = pb.mi["BoatWood"]

        # Outer & inner hull shells
        for shell_idx, thick in enumerate([0.0, 0.065]):
            first = len(pb.verts)
            for iy in range(n_y + 1):
                v = iy / n_y  # 0 = bow (-Y), 1 = stern (+Y)
                t = v * 2.0 - 1.0  # -1..+1
                py = t * 3.15
                # Graceful pointed canoe beam curve
                beam = max(0.03, 0.74 * (1.0 - t * t) ** 0.72) - thick
                # Sheer line rises dramatically at upturned prow & sternpost!
                sheer_z = 0.68 + 0.52 * (t ** 4)
                keel_z = 0.04 + 0.34 * (t ** 4) + thick
                for isec in range(n_s + 1):
                    s = isec / n_s  # 0..1 across U profile
                    ang = -pi * 0.5 + pi * s  # -pi/2 (port) .. 0 (keel) .. +pi/2 (starboard)
                    px = sin(ang) * max(0.01, beam)
                    # Smooth rounded bilge
                    u_depth = cos(ang) ** 0.85
                    pz = sheer_z - (sheer_z - keel_z) * u_depth
                    pb.verts.append((px, py, pz))
                    pb.uvs.append((s * 2.0, v * 3.0))

            stride = n_s + 1
            for iy in range(n_y):
                r0, r1 = first + iy * stride, first + (iy + 1) * stride
                for isec in range(n_s):
                    if shell_idx == 0:
                        pb.faces.append((r0 + isec, r1 + isec, r1 + isec + 1, r0 + isec + 1))
                        # Upper painted teal band near gunwale, vibrant terracotta lower hull
                        pb.fmats.append(mi_teal if (isec <= 2 or isec >= n_s - 3) else mi_red)
                    else:
                        pb.faces.append((r0 + isec, r0 + isec + 1, r1 + isec + 1, r1 + isec))
                        pb.fmats.append(mi_wood)

        # Upturned carved wooden prow & sternpost finials (linggi)
        for end_s in (-1.0, 1.0):
            pb.rbox("BoatWood", 0.0, end_s * 3.22, 1.32, 0.048, 0.14, 0.24, rx=-end_s * 0.35, p=0.4, segs=10)

        # Transverse wooden thwarts (benches) + floorboards
        for by, bw in [(-1.55, 0.54), (-0.35, 0.70), (0.85, 0.68), (1.85, 0.48)]:
            pb.rbox("BoatWood", 0.0, by, 0.56, bw, 0.16, 0.028, p=0.25, segs=10)
        pb.rbox("BoatWood", 0.0, 0.0, 0.18, 0.38, 2.25, 0.025, p=0.25, segs=12)

        # Classic Indonesian Bamboo Outriggers (Cadik) on both sides!
        for by in (-0.95, 0.95):
            # Arched bamboo crossbeams spanning across hull to outrigger floats
            pb.cyl("BoatBamboo", 0.0, by, 0.74, 0.036, 0.036, 3.25, segs=10, ry=pi * 0.5)
            for side in (-1.0, 1.0):
                # Angled struts connecting crossbeam down to bamboo pontoon
                pb.cyl("BoatBamboo", side * 1.56, by, 0.52, 0.028, 0.028, 0.48, segs=8, ry=-side * 0.22)
                pb.rbox("BoatRope", side * 1.50, by, 0.73, 0.05, 0.05, 0.05, p=0.5, segs=8)
        for side in (-1.0, 1.0):
            # Buoyant tapered bamboo pontoon floats (cadik)
            pb.cyl("BoatBamboo", side * 1.62, 0.0, 0.28, 0.075, 0.075, 4.2, segs=12, rx=pi * 0.5)
            for end_s in (-1.0, 1.0):
                pb.sphere("BoatBamboo", side * 1.62, end_s * 2.15, 0.32, 0.072, 0.24, 0.068, segs=10, rings=6, rx=-end_s * 0.22)

        # Woven fish basket + coiled anchor rope + wooden oar
        pb.cyl("BoatBamboo", -0.22, 0.35, 0.38, 0.22, 0.28, 0.34, segs=16)
        pb.torus("BoatRope", 0.18, -1.95, 0.38, 0.16, 0.042, segs_u=18, segs_v=8)
        pb.cyl("BoatWood", 0.36, 0.40, 0.68, 0.020, 0.020, 2.2, segs=8, rx=pi * 0.48)
        pb.rbox("BoatWood", 0.36, 1.52, 0.62, 0.095, 0.28, 0.014, p=0.35, segs=10)

        # Tapered wooden mast + angled lateen yard/boom + billowed canvas sail!
        pb.cyl("BoatWood", 0.0, -0.45, 2.45, 0.058, 0.032, 4.35, segs=12)
        pb.cyl("BoatBamboo", 0.06, 0.35, 2.95, 0.032, 0.020, 3.85, segs=10, rx=0.68)
        pb.cyl("BoatBamboo", 0.06, 0.55, 1.42, 0.028, 0.022, 2.95, segs=10, rx=pi * 0.46)

        # Gracefully billowed wind-filled sail surface (double-sided thickness via 2 offset grids)
        nu, nv = 12, 12
        mi_sail = pb.mi["BoatSail"]
        mi_stripe = pb.mi["BoatSailStripe"]
        for side_off in (-0.014, 0.014):
            s0 = len(pb.verts)
            for iv in range(nv + 1):
                v = iv / nv  # 0 = bottom boom, 1 = top peak
                for iu in range(nu + 1):
                    u = iu / nu  # 0 = luff (front mast), 1 = trailing leech
                    # Triangular lateen taper as u & v vary
                    y_pos = -0.35 + u * (2.65 * (1.0 - 0.58 * v)) + v * 0.12
                    z_pos = 1.45 + v * 2.55 - u * (0.45 * v)
                    # Smooth wind belly billow!
                    billow = 0.42 * sin(u * pi) * sin(v * pi) + 0.08 * sin(u * pi * 2.0) * sin(v * pi)
                    x_pos = 0.08 + billow + side_off
                    pb.verts.append((x_pos, y_pos, z_pos))
                    pb.uvs.append((u * 2.0, v * 2.0))
            st = nu + 1
            for iv in range(nv):
                for iu in range(nu):
                    a, b = s0 + iv * st + iu, s0 + (iv + 1) * st + iu
                    if side_off > 0:
                        pb.faces.append((a, a + 1, b + 1, b))
                    else:
                        pb.faces.append((a, b, b + 1, a + 1))
                    pb.fmats.append(mi_stripe if iv in (4, 5) else mi_sail)

        pb.build(sc)
        export_scene_glb(sc, "perahu.glb")
    finally:
        cleanup_scene(sc, orig, mats, imgs)


# =====================================================================
# 4. INDONESIAN GEROBAK WARUNG / KAKI LIMA CART (gerobak.glb)
# =====================================================================
def build_gerobak():
    orig = bpy.context.window.scene
    sc = bpy.data.scenes.new("BuildGerobak")
    bpy.context.window.scene = sc
    imgs = make_shared_textures()
    mats = [
        make_mat("CartBody", 0x156858, rough=0.68, imgs=imgs, tex="Wood", nor_s=0.48, uv_s=3.5),
        make_mat("CartWood", 0x6f3e20, rough=0.66, imgs=imgs, tex="Wood", nor_s=0.52, uv_s=3.5),
        make_mat("CartTrim", 0xd69f56, rough=0.62, imgs=imgs, tex="Wood", nor_s=0.35, uv_s=4.0),
        make_mat("CartSteel", 0xd2d8dc, rough=0.22, metal=0.92),
        make_mat("CartGlass", 0xdcf4fa, rough=0.04, metal=0.06, coat=1.0, alpha=0.22),
        make_mat("CartCanopyRed", 0xb82b22, rough=0.86, imgs=imgs, tex="Canvas", nor_s=0.45, uv_s=3.0),
        make_mat("CartCanopyCream", 0xf7ebd0, rough=0.86, imgs=imgs, tex="Canvas", nor_s=0.42, uv_s=3.0),
        make_mat("CartRubber", 0x201e1c, rough=0.85, imgs=imgs, tex="Rubber", nor_s=0.5, uv_s=4.0),
        make_mat("CartTinBlue", 0x1e6ea8, rough=0.28, metal=0.68, coat=0.5),
        make_mat("CartFoodGold", 0xdd8d24, rough=0.68),
        make_mat("CartFoodRed", 0xb8301c, rough=0.58),
        make_mat("CartFoodGreen", 0x4b7d2c, rough=0.72),
        make_mat("CartLamp", 0xffe4a0, rough=0.15, emit_hex=0xffcc66, emit_str=2.2),
    ]
    try:
        pb = PartBuilder("Gerobak", mats)

        # Cabinet length along Y (~2.2m), depth along X (~0.98m), front facing +X!
        # Lower painted wooden cabinet body with paneled framing
        pb.rbox("CartBody", 0.0, 0.0, 0.84, 0.47, 1.06, 0.39, p=0.22, segs=18)
        # Beveled vertical & horizontal wooden paneling trim on all sides
        for py in (-1.04, -0.35, 0.35, 1.04):
            for sx in (-0.48, 0.48):
                pb.rbox("CartTrim", sx, py, 0.84, 0.022, 0.036, 0.37, p=0.3, segs=8)
        for pz in (0.50, 1.18):
            pb.rbox("CartTrim", 0.0, 0.0, pz, 0.495, 1.08, 0.026, p=0.25, segs=12)
        # Varnished solid wood counter slab with generous overhang
        pb.rbox("CartWood", 0.02, 0.0, 1.24, 0.58, 1.16, 0.042, p=0.25, segs=16)

        # Twin spoked rubber-tired wooden cart wheels (on sides X = +/-0.53, centered at Y = 0.0, Z = 0.35)
        for sx in (-0.53, 0.53):
            pb.torus("CartRubber", sx, 0.0, 0.35, 0.30, 0.048, segs_u=26, segs_v=12, ry=pi * 0.5)
            pb.torus("CartSteel", sx, 0.0, 0.35, 0.255, 0.020, segs_u=24, segs_v=8, ry=pi * 0.5)
            pb.cyl("CartWood", sx, 0.0, 0.35, 0.055, 0.055, 0.11, segs=14, ry=pi * 0.5)
            for k in range(10):
                ang = k * pi / 10.0
                pb.cyl("CartSteel", sx, 0.0, 0.35, 0.009, 0.009, 0.52, segs=6, rx=ang)
        # Heavy steel axle + wooden kickstand legs at front/back ends + push handles
        pb.cyl("CartSteel", 0.0, 0.0, 0.35, 0.024, 0.024, 1.14, segs=10, ry=pi * 0.5)
        for py in (-0.88, 0.88):
            for sx in (-0.36, 0.36):
                pb.rbox("CartWood", sx, py, 0.24, 0.032, 0.032, 0.24, p=0.25, segs=8)
        for sx in (-0.36, 0.36):
            pb.cyl("CartWood", sx, 1.24, 1.08, 0.024, 0.024, 0.42, segs=10, rx=pi * 0.5)

        # Glass Showcase Cabinet (Etalase Kaca) on Y: -0.98 .. +0.34
        et_y = -0.32
        # Wooden frame posts of etalase
        for sx in (-0.42, 0.42):
            for py in (-0.96, 0.32):
                pb.rbox("CartWood", sx, py, 1.66, 0.026, 0.026, 0.40, p=0.25, segs=8)
        pb.rbox("CartWood", 0.0, et_y, 2.06, 0.45, 0.67, 0.026, p=0.25, segs=12)
        pb.rbox("CartTrim", 0.0, et_y, 1.66, 0.40, 0.62, 0.016, p=0.2, segs=10)  # middle shelf
        # Transparent glass walls (front, left, right)
        pb.rbox("CartGlass", 0.42, et_y, 1.66, 0.008, 0.62, 0.38, p=0.2, segs=8)
        pb.rbox("CartGlass", 0.0, -0.96, 1.66, 0.40, 0.008, 0.38, p=0.2, segs=8)
        pb.rbox("CartGlass", 0.0, 0.32, 1.66, 0.40, 0.008, 0.38, p=0.2, segs=8)

        # Appetizing food trays inside the glass showcase!
        tray_specs = [
            (-0.72, 1.32, "CartFoodGold"),   # gorengan / bakwan
            (-0.32, 1.32, "CartFoodRed"),    # sambal balado / rendang
            (0.08,  1.32, "CartFoodGreen"),  # tumis kangkung / sayur
            (-0.55, 1.72, "CartFoodGold"),   # tahu / tempe goreng
            (-0.08, 1.72, "CartCanopyCream"),# nasi uduk / lontong
        ]
        for ty, tz, fmat in tray_specs:
            pb.rbox("CartSteel", 0.04, ty, tz, 0.24, 0.16, 0.025, p=0.3, segs=10)
            for k in range(5):
                ang = k * 1.25
                pb.sphere(fmat, 0.04 + 0.08 * cos(ang), ty + 0.06 * sin(ang), tz + 0.045, 0.055, 0.055, 0.038, segs=10, rings=6)

        # Stainless Steel Steamer Pot (Dandang Cilok / Kuah Bakso) on Y = +0.72
        pb.cyl("CartSteel", 0.0, 0.72, 1.46, 0.24, 0.25, 0.38, segs=22)
        pb.cyl("CartSteel", 0.0, 0.72, 1.67, 0.26, 0.21, 0.05, segs=22)  # domed lid
        pb.sphere("CartWood", 0.0, 0.72, 1.72, 0.032, 0.032, 0.024, segs=10, rings=6)  # lid knob
        # Ladle handle peeking out
        pb.cyl("CartSteel", 0.18, 0.68, 1.72, 0.010, 0.010, 0.34, segs=8, ry=0.55)

        # Iconic Indonesian Blue Metal Cracker Tin (Kaleng Kerupuk) sitting on top of showcase!
        pb.rbox("CartTinBlue", 0.12, -0.68, 2.24, 0.15, 0.15, 0.16, p=0.22, segs=12)
        pb.cyl("CartSteel", 0.12, -0.68, 2.41, 0.11, 0.11, 0.035, segs=16)  # tin lid
        pb.rbox("CartCanopyCream", 0.275, -0.68, 2.24, 0.006, 0.10, 0.10, p=0.2, segs=8)  # kerupuk window

        # Condiment bottles (kecap, sambal, vinegar) lined on top shelf
        for bi, (by, bcol) in enumerate([(0.02, "CartRubber"), (0.14, "CartFoodRed"), (0.26, "CartFoodGold")]):
            pb.cyl(bcol, 0.16, by, 2.18, 0.034, 0.030, 0.18, segs=12)
            pb.cyl("CartSteel", 0.16, by, 2.29, 0.016, 0.014, 0.05, segs=10)

        # Four corner canopy posts + roof rafters
        for sx in (-0.46, 0.46):
            for py in (-1.04, 1.04):
                pb.rbox("CartWood", sx, py, 1.88, 0.032, 0.032, 0.64, p=0.25, segs=8)
        for py in (-1.04, 1.04):
            pb.rbox("CartWood", 0.0, py, 2.52, 0.92, 0.04, 0.04, ry=0.10, p=0.25, segs=8)

        # Draped striped fabric awning (terpal warung) with scalloped hanging valance
        n_stripes = 12
        for si in range(n_stripes):
            smat = "CartCanopyCream" if si % 2 else "CartCanopyRed"
            sy = -1.16 + (si + 0.5) * (2.32 / n_stripes)
            sw = (2.32 / n_stripes) * 0.51
            # Pitched canopy panel
            pb.rbox(smat, 0.02, sy, 2.58, 0.96, sw, 0.022, ry=0.11, p=0.35, segs=10)
            # Scalloped front & back hanging valance flap
            pb.rbox(smat, 0.96, sy, 2.38, 0.020, sw * 0.92, 0.11, p=0.55, segs=10)
            pb.rbox(smat, -0.92, sy, 2.58, 0.020, sw * 0.92, 0.10, p=0.55, segs=10)

        # Hanging warm Edison bulb + enamel tin reflector shade!
        pb.cyl("CartRubber", 0.12, 0.0, 2.40, 0.008, 0.008, 0.24, segs=6)
        pb.cyl("CartTinBlue", 0.12, 0.0, 2.29, 0.11, 0.035, 0.06, segs=16)
        pb.sphere("CartLamp", 0.12, 0.0, 2.24, 0.042, 0.042, 0.055, segs=12, rings=8)

        pb.build(sc)
        export_scene_glb(sc, "gerobak.glb")
    finally:
        cleanup_scene(sc, orig, mats, imgs)


def build_all():
    build_vespa()
    build_angkot()
    build_perahu()
    build_gerobak()


if __name__ == "__main__":
    build_all()
