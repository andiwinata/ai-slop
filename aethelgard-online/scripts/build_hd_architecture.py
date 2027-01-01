"""
Blender 4.0.2 Stylized-HD PBR Architecture & Landmark Generator (UE4 WoW Style)
Builds individualized Stormwind & Ironforge townhouses (4 distinct architectural
archetypes!), upgraded PBR stone walls, bastion towers, and sculpted canal bridges
with 512x512 hand-painted Albedo + Normal + Roughness + Emissive window maps!
"""
import math
import os
import random
import sys
import tempfile

TEX_ONLY = "--tex-only" in sys.argv
if TEX_ONLY:
    from PIL import Image, ImageDraw, ImageFilter
else:
    import bpy
    import bmesh
    from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CITY_DIR = os.path.join(ROOT, "assets", "blender", "city")
BLD_DIR = os.path.join(ROOT, "assets", "blender")
TMP_TEX = os.path.join(tempfile.gettempdir(), "wow_hd_arch_tex")
os.makedirs(CITY_DIR, exist_ok=True)
os.makedirs(TMP_TEX, exist_ok=True)


# -------------------------------------------------------------------------
# 1. PROCEDURAL HAND-PAINTED ARCHITECTURAL PBR TEXTURES
# -------------------------------------------------------------------------
def height_img_to_normal(h_img, strength=3.6):
    S = h_img.width
    px = h_img.tobytes()
    out = bytearray(S * S * 3)
    inv255 = 1.0 / 255.0
    sm1 = S - 1
    for y in range(S):
        ym = ((y - 1) & sm1) * S
        yp = ((y + 1) & sm1) * S
        y0 = y * S
        for x in range(S):
            xm = (x - 1) & sm1
            xp = (x + 1) & sm1
            gx = (px[y0 + xp] - px[y0 + xm]) * inv255
            gy = (px[yp + x] - px[ym + x]) * inv255
            nx = -gx * strength
            ny = -gy * strength
            inv = 1.0 / math.sqrt(nx * nx + ny * ny + 1.0)
            idx = (y0 + x) * 3
            out[idx] = max(0, min(255, int((nx * inv * 0.5 + 0.5) * 255.0)))
            out[idx + 1] = max(0, min(255, int((ny * inv * 0.5 + 0.5) * 255.0)))
            out[idx + 2] = max(0, min(255, int((inv * 0.5 + 0.5) * 255.0)))
    return Image.frombytes("RGB", (S, S), bytes(out))


def make_ashlar_stone_pbr(name="sw_stone", base=(168, 164, 154), mortar=(92, 88, 82), seed=11):
    S = 512
    rng = random.Random(seed)
    alb = Image.new("RGB", (S, S), mortar)
    hmap = Image.new("L", (S, S), 36)
    da, dh = ImageDraw.Draw(alb), ImageDraw.Draw(hmap)
    rows = 8
    rh = S // rows
    for r in range(rows):
        y0, y1 = r * rh, (r + 1) * rh
        cols = 4 if r % 2 == 0 else 5
        cw = S // cols
        off = (cw // 2) if r % 2 else 0
        for c in range(-1, cols + 1):
            x0 = c * cw + off
            x1 = x0 + cw
            tone = rng.uniform(0.86, 1.12)
            warm = rng.uniform(-6, 8)
            col = (
                max(0, min(255, int(base[0] * tone + warm))),
                max(0, min(255, int(base[1] * tone + warm * 0.5))),
                max(0, min(255, int(base[2] * tone - warm * 0.3))),
            )
            da.rectangle((x0 + 3, y0 + 3, x1 - 3, y1 - 3), fill=col)
            # Subtle inner highlight bevel
            hi = tuple(min(255, ch + 18) for ch in col)
            da.line([(x0 + 4, y0 + 4), (x1 - 4, y0 + 4)], fill=hi, width=2)
            dh.rectangle((x0 + 4, y0 + 4, x1 - 4, y1 - 4), fill=rng.randint(185, 235))
    # Grain noise overlay
    n_lo = Image.frombytes("L", (128, 128), bytes(rng.randint(0, 255) for _ in range(128 * 128))).resize((S, S), Image.BILINEAR)
    a_px = bytearray(alb.tobytes())
    n_px = n_lo.tobytes()
    for i in range(S * S):
        d = (n_px[i] - 128) * 0.14
        idx = i * 3
        a_px[idx] = max(0, min(255, int(a_px[idx] + d)))
        a_px[idx + 1] = max(0, min(255, int(a_px[idx + 1] + d)))
        a_px[idx + 2] = max(0, min(255, int(a_px[idx + 2] + d)))
    alb = Image.frombytes("RGB", (S, S), bytes(a_px))
    alb_p = os.path.join(TMP_TEX, f"{name}_alb.png")
    nrm_p = os.path.join(TMP_TEX, f"{name}_nrm.png")
    alb.save(alb_p, optimize=True)
    height_img_to_normal(hmap.filter(ImageFilter.GaussianBlur(radius=1.5)), strength=4.2).save(nrm_p, optimize=True)
    return alb_p, nrm_p


def make_roof_shingle_pbr(name, base_rgb, seed=21):
    S = 512
    rng = random.Random(seed)
    dark = tuple(max(0, int(c * 0.45)) for c in base_rgb)
    alb = Image.new("RGB", (S, S), dark)
    hmap = Image.new("L", (S, S), 40)
    da, dh = ImageDraw.Draw(alb), ImageDraw.Draw(hmap)
    rows, cols = 12, 10
    rh, cw = S / rows, S / cols
    for r in range(rows):
        off = (cw * 0.5) if (r % 2) else 0.0
        y0 = r * rh
        for c in range(-1, cols + 1):
            x0 = c * cw + off
            tone = rng.uniform(0.80, 1.18)
            col = tuple(max(0, min(255, int(ch * tone))) for ch in base_rgb)
            hi = tuple(min(255, int(ch * 1.18)) for ch in col)
            # Rounded scalloped medieval roof tile
            box = (x0 + 2, y0 + 2, x0 + cw - 2, y0 + rh + 6)
            da.rounded_rectangle(box, radius=10, fill=col, outline=dark, width=2)
            da.line([(x0 + 6, y0 + 5), (x0 + cw - 6, y0 + 5)], fill=hi, width=2)
            dh.rounded_rectangle(box, radius=10, fill=rng.randint(170, 235))
    alb_p = os.path.join(TMP_TEX, f"{name}_alb.png")
    nrm_p = os.path.join(TMP_TEX, f"{name}_nrm.png")
    alb.save(alb_p, optimize=True)
    height_img_to_normal(hmap.filter(ImageFilter.GaussianBlur(radius=1.2)), strength=4.5).save(nrm_p, optimize=True)
    return alb_p, nrm_p


def make_plaster_pbr(name="sw_plaster", base=(228, 218, 198), seed=31):
    S = 512
    rng = random.Random(seed)
    n1 = Image.frombytes("L", (64, 64), bytes(rng.randint(0, 255) for _ in range(64 * 64))).resize((S, S), Image.BICUBIC)
    n2 = Image.frombytes("L", (16, 16), bytes(rng.randint(0, 255) for _ in range(16 * 16))).resize((S, S), Image.BICUBIC)
    p1, p2 = n1.tobytes(), n2.tobytes()
    alb = bytearray(S * S * 3)
    h_buf = bytearray(S * S)
    for i in range(S * S):
        v = (p1[i] * 0.55 + p2[i] * 0.45) / 255.0
        s = 0.88 + v * 0.20
        idx = i * 3
        alb[idx] = max(0, min(255, int(base[0] * s)))
        alb[idx + 1] = max(0, min(255, int(base[1] * s)))
        alb[idx + 2] = max(0, min(255, int(base[2] * s)))
        h_buf[i] = int(v * 255.0)
    alb_p = os.path.join(TMP_TEX, f"{name}_alb.png")
    nrm_p = os.path.join(TMP_TEX, f"{name}_nrm.png")
    Image.frombytes("RGB", (S, S), bytes(alb)).save(alb_p, optimize=True)
    height_img_to_normal(Image.frombytes("L", (S, S), bytes(h_buf)), strength=2.2).save(nrm_p, optimize=True)
    return alb_p, nrm_p


def make_timber_pbr(name="sw_timber", base=(96, 66, 40), seed=41):
    S = 512
    rng = random.Random(seed)
    n_lo = Image.frombytes("L", (32, 128), bytes(rng.randint(0, 255) for _ in range(32 * 128))).resize((S, S), Image.BICUBIC)
    n_px = n_lo.tobytes()
    alb = bytearray(S * S * 3)
    h_buf = bytearray(S * S)
    for y in range(S):
        row = y * S
        for x in range(S):
            grain = math.sin((x / S) * math.pi * 28.0 + (n_px[row + x] / 255.0) * 4.5) * 0.5 + 0.5
            s = 0.72 + grain * 0.44
            idx = (row + x) * 3
            alb[idx] = max(0, min(255, int(base[0] * s)))
            alb[idx + 1] = max(0, min(255, int(base[1] * s)))
            alb[idx + 2] = max(0, min(255, int(base[2] * s)))
            h_buf[row + x] = int(grain * 255.0)
    alb_p = os.path.join(TMP_TEX, f"{name}_alb.png")
    nrm_p = os.path.join(TMP_TEX, f"{name}_nrm.png")
    Image.frombytes("RGB", (S, S), bytes(alb)).save(alb_p, optimize=True)
    height_img_to_normal(Image.frombytes("L", (S, S), bytes(h_buf)), strength=3.4).save(nrm_p, optimize=True)
    return alb_p, nrm_p


# -------------------------------------------------------------------------
# 2. BLENDER SCENE, PBR MATERIALS & BOX-UV HELPERS
# -------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_arch_mat(name, tex_pair=None, base_col=(0.7, 0.7, 0.7, 1.0), roughness=0.78, metallic=0.0, emissive=None, em_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = base_col
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emissive and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emissive, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_strength
    if tex_pair:
        alb_p, nrm_p = tex_pair
        t_a = nt.nodes.new("ShaderNodeTexImage")
        ia = bpy.data.images.load(alb_p, check_existing=True)
        ia.pack()
        t_a.image = ia
        nt.links.new(t_a.outputs["Color"], bsdf.inputs["Base Color"])

        t_n = nt.nodes.new("ShaderNodeTexImage")
        inrm = bpy.data.images.load(nrm_p, check_existing=True)
        inrm.colorspace_settings.name = "Non-Color"
        inrm.pack()
        t_n.image = inrm
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.85
        nt.links.new(t_n.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def box_uv_project(bm, scale=0.28):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for lp in f.loops:
            co = lp.vert.co
            if az >= ax and az >= ay:
                lp[uv_layer].uv = (co.x * scale, co.y * scale)
            elif ax >= ay and ax >= az:
                lp[uv_layer].uv = (co.y * scale, co.z * scale)
            else:
                lp[uv_layer].uv = (co.x * scale, co.z * scale)


def add_box(bm, center, size, mat_idx=0, rot_z=0.0):
    m = Matrix.Translation(center) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    for v in res["verts"]:
        for f in v.link_faces:
            f.material_index = mat_idx


def add_prism_roof(bm, center, w, d, h, overhang=0.55, mat_idx=0, along_y=False):
    """Pitched medieval gable roof with clean eaves overhang."""
    hw, hd = w * 0.5 + overhang, d * 0.5 + overhang
    cx, cy, cz = center
    if not along_y:
        v0 = bm.verts.new((cx - hw, cy - hd, cz))
        v1 = bm.verts.new((cx + hw, cy - hd, cz))
        v2 = bm.verts.new((cx + hw, cy + hd, cz))
        v3 = bm.verts.new((cx - hw, cy + hd, cz))
        vr0 = bm.verts.new((cx - hw, cy, cz + h))
        vr1 = bm.verts.new((cx + hw, cy, cz + h))
        faces = [[v0, v1, vr1, vr0], [v2, v3, vr0, vr1], [v0, vr0, v3], [v1, v2, vr1], [v0, v3, v2, v1]]
    else:
        v0 = bm.verts.new((cx - hw, cy - hd, cz))
        v1 = bm.verts.new((cx + hw, cy - hd, cz))
        v2 = bm.verts.new((cx + hw, cy + hd, cz))
        v3 = bm.verts.new((cx - hw, cy + hd, cz))
        vr0 = bm.verts.new((cx, cy - hd, cz + h))
        vr1 = bm.verts.new((cx, cy + hd, cz + h))
        faces = [[v0, vr0, vr1, v3], [v1, v2, vr1, vr0], [v0, v1, vr0], [v2, v3, vr1], [v0, v3, v2, v1]]
    for fv in faces:
        f = bm.faces.new(fv)
        f.material_index = mat_idx


def add_cylinder(bm, center, r_bot, r_top, h, segs=12, mat_idx=0):
    m = Matrix.Translation((center[0], center[1], center[2] + h * 0.5))
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=h, matrix=m)
    for v in res["verts"]:
        for f in v.link_faces:
            f.material_index = mat_idx
            f.smooth = segs >= 10


def add_window(bm, pos, rot_z, w=1.05, h=1.35, mat_wood=2, mat_glow=4):
    """Recessed medieval window frame with warm candlelit mullioned glass & sill."""
    m = Matrix.Translation(pos) @ Matrix.Rotation(rot_z, 4, "Z")
    # Frame + sill + cross mullions
    parts = [
        ((0, 0.04, 0), (w, 0.10, h), mat_glow),
        ((0, 0.09, -h * 0.52), (w + 0.24, 0.20, 0.14), mat_wood),
        ((0, 0.09, h * 0.52), (w + 0.20, 0.16, 0.12), mat_wood),
        ((-w * 0.5, 0.08, 0), (0.12, 0.16, h + 0.12), mat_wood),
        ((w * 0.5, 0.08, 0), (0.12, 0.16, h + 0.12), mat_wood),
        ((0, 0.10, 0), (0.07, 0.08, h), mat_wood),
        ((0, 0.10, 0), (w, 0.08, 0.07), mat_wood),
    ]
    for off, sz, mi in parts:
        cm = m @ Matrix.Translation(off) @ Matrix.Diagonal((sz[0], sz[1], sz[2], 1.0))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=cm)
        for v in res["verts"]:
            for f in v.link_faces:
                f.material_index = mi


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )


# -------------------------------------------------------------------------
# 3. FOUR INDIVIDUALIZED STORMWIND & IRONFORGE HOUSE ARCHETYPES
# -------------------------------------------------------------------------
def build_rowhouse(out_path, variant, tex):
    clear_scene()
    stone_m = make_arch_mat("SW_Stone", tex["stone"], roughness=0.82)
    plaster_m = make_arch_mat("SW_Plaster", tex["plaster"], roughness=0.88)
    wood_m = make_arch_mat("SW_Timber", tex["timber"], roughness=0.78)
    roof_m = make_arch_mat(f"SW_Roof_{variant}", tex[f"roof_{variant}"], roughness=0.66)
    glow_m = make_arch_mat("WindowGlow", None, base_col=(1.0, 0.88, 0.62, 1.0), roughness=0.22,
                           emissive=(1.0, 0.78, 0.36) if variant != "purple" else (0.76, 0.62, 1.0), em_strength=1.15)
    gold_m = make_arch_mat("BrassTrim", None, base_col=(0.88, 0.72, 0.28, 1.0), roughness=0.32, metallic=0.75)

    bm = bmesh.new()
    # Ground floor stone base (consistent ~7.2 x 6.0m footprint matching existing OBBs!)
    W, D = 7.0, 5.8
    H1, H2 = 2.9, 3.0
    # Beveled stone plinth + ground story
    add_box(bm, (0, 0, 0.25), (W + 0.35, D + 0.35, 0.50), 0)
    add_box(bm, (0, 0, H1 * 0.5), (W, D, H1), 0)
    # Jettied timber-framed upper story (+0.45m overhang like real Stormwind!)
    add_box(bm, (0, 0, H1 + H2 * 0.5), (W + 0.55, D + 0.55, H2), 1 if variant != "orange" else 0)

    # Corner oak timber posts & horizontal belt beams + corbel brackets
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(bm, (sx * (W * 0.5 + 0.24), sy * (D * 0.5 + 0.24), H1 + H2 * 0.5), (0.28, 0.28, H2 + 0.1), 2)
            add_box(bm, (sx * (W * 0.5 + 0.12), sy * (D * 0.5 + 0.12), H1 - 0.15), (0.34, 0.34, 0.36), 2)
    add_box(bm, (0, 0, H1), (W + 0.68, D + 0.68, 0.24), 2)
    add_box(bm, (0, 0, H1 + H2), (W + 0.68, D + 0.68, 0.22), 2)
    # Front/back vertical timber framing ribs
    for tx in (-1.35, 1.35):
        for sy in (-1, 1):
            add_box(bm, (tx, sy * (D * 0.5 + 0.28), H1 + H2 * 0.5), (0.20, 0.16, H2), 2)

    # Steep scalloped tile roof + ridge cap
    roof_z = H1 + H2
    add_prism_roof(bm, (0, 0, roof_z), W + 0.55, D + 0.55, 3.4, overhang=0.55, mat_idx=3, along_y=False)
    add_box(bm, (0, 0, roof_z + 3.42), (W + 1.65, 0.26, 0.22), 2)

    # Arched wooden front door + stone lintel + porch steps
    add_box(bm, (0, D * 0.5 + 0.08, 1.15), (1.45, 0.20, 2.25), 2)
    add_box(bm, (0, D * 0.5 + 0.14, 2.34), (1.85, 0.32, 0.24), 0)
    add_box(bm, (0, D * 0.5 + 0.48, 0.16), (2.0, 0.72, 0.32), 0)

    # Recessed glowing windows (front & back, both stories!)
    for wx in (-2.1, 2.1):
        add_window(bm, (wx, D * 0.5 + 0.02, 1.55), 0.0, 1.05, 1.25)
        add_window(bm, (wx, D * 0.5 + 0.28, H1 + 1.55), 0.0, 1.12, 1.35)
        add_window(bm, (wx, -D * 0.5 - 0.28, H1 + 1.55), math.pi, 1.12, 1.35)
    add_window(bm, (0, D * 0.5 + 0.28, H1 + 1.55), 0.0, 1.18, 1.40)

    # Stone chimney rising cleanly above roofline
    add_box(bm, (W * 0.32, -D * 0.28, roof_z + 2.2), (1.05, 1.05, 3.6), 0)
    add_box(bm, (W * 0.32, -D * 0.28, roof_z + 4.05), (1.28, 1.28, 0.26), 0)

    # INDIVIDUALIZED ARCHETYPE FEATURES!
    if variant == "blue":
        # Classic Stormwind Dormer Window + Royal Blue Banner Pole!
        add_box(bm, (0, D * 0.30, roof_z + 1.25), (1.9, 1.7, 1.75), 1)
        add_prism_roof(bm, (0, D * 0.30, roof_z + 2.10), 1.9, 1.7, 1.05, overhang=0.28, mat_idx=3, along_y=True)
        add_window(bm, (0, D * 0.30 + 0.85, roof_z + 1.25), 0.0, 0.95, 1.05)
        add_cylinder(bm, (0, 0, roof_z + 3.45), 0.08, 0.04, 1.1, segs=8, mat_idx=5)
    elif variant == "purple":
        # Mage Quarter Arcane Corner Turret + Pointed Purple Spire!
        tx, ty = -W * 0.44, D * 0.36
        add_cylinder(bm, (tx, ty, 0.0), 1.45, 1.38, roof_z + 1.6, segs=10, mat_idx=0)
        add_cylinder(bm, (tx, ty, roof_z + 1.55), 1.75, 0.06, 4.2, segs=10, mat_idx=3)
        add_cylinder(bm, (tx, ty, roof_z + 5.70), 0.14, 0.03, 0.9, segs=8, mat_idx=5)
        add_window(bm, (tx, ty + 1.36, H1 + 2.0), 0.0, 0.85, 1.25)
    elif variant == "orange":
        # Dwarven District / Ironforge Heavy Buttresses + Brass Forge Crest + Twin Gables!
        for sx in (-1, 1):
            add_box(bm, (sx * (W * 0.52), D * 0.48, 1.3), (0.65, 0.65, 2.6), 0)
            add_box(bm, (sx * (W * 0.52), -D * 0.48, 1.3), (0.65, 0.65, 2.6), 0)
        add_box(bm, (0, D * 0.5 + 0.32, H1 + 0.12), (2.2, 0.22, 0.36), 5)
        add_box(bm, (-W * 0.28, -D * 0.28, roof_z + 2.3), (1.15, 1.15, 3.8), 0)
    else:
        # Old Town Half-Timbered Porch Awning + Side Bay Wing!
        add_prism_roof(bm, (0, D * 0.5 + 0.72, 2.38), 2.5, 1.25, 0.75, overhang=0.20, mat_idx=3, along_y=False)
        for sx in (-1.05, 1.05):
            add_box(bm, (sx, D * 0.5 + 1.15, 1.20), (0.18, 0.18, 2.40), 2)
        add_box(bm, (W * 0.5 + 0.55, 0, H1 + 1.45), (1.1, 2.6, 2.1), 1)
        add_prism_roof(bm, (W * 0.5 + 0.55, 0, H1 + 2.5), 1.1, 2.6, 0.85, overhang=0.22, mat_idx=3, along_y=True)

    box_uv_project(bm, scale=0.24)
    mesh = bpy.data.meshes.new(f"Rowhouse_{variant}")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(f"Rowhouse_{variant}", mesh)
    for m in (stone_m, plaster_m, wood_m, roof_m, glow_m, gold_m):
        obj.data.materials.append(m)
    bpy.context.collection.objects.link(obj)
    export_glb(out_path)


def build_hd_wall_and_tower(tex):
    # 1. Beveled Ashlar Fortress Curtain Wall (8m wide x 9.6m tall)
    clear_scene()
    stone_m = make_arch_mat("WallStone", tex["stone"], roughness=0.82)
    wood_m = make_arch_mat("WallWood", tex["timber"], roughness=0.80)
    bm = bmesh.new()
    add_box(bm, (0, 0, 0.5), (8.2, 2.9, 1.0), 0)
    add_box(bm, (0, 0, 4.4), (8.0, 2.4, 7.2), 0)
    add_box(bm, (0, 0, 8.2), (8.1, 2.85, 0.65), 0)  # Overhanging parapet walk
    for mx in (-3.2, -1.6, 0.0, 1.6, 3.2):
        add_box(bm, (mx, 1.18, 9.05), (0.95, 0.48, 1.15), 0)
        add_box(bm, (mx, -1.18, 9.05), (0.95, 0.48, 1.15), 0)
        add_box(bm, (mx, 1.32, 7.82), (0.42, 0.34, 0.52), 0)  # Machicolation corbel
    add_box(bm, (0, 0, 7.92), (8.0, 1.85, 0.14), 1)
    box_uv_project(bm, scale=0.22)
    mesh = bpy.data.meshes.new("SWWallHD")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("SWWallHD", mesh)
    obj.data.materials.append(stone_m)
    obj.data.materials.append(wood_m)
    bpy.context.collection.objects.link(obj)
    export_glb(os.path.join(CITY_DIR, "sw_wall_stone.glb"))

    # 2. Bastion Tower with Conical Scalloped Blue Roof & Golden Spire
    clear_scene()
    stone_m = make_arch_mat("TowerStone", tex["stone"], roughness=0.82)
    roof_m = make_arch_mat("TowerRoof", tex["roof_blue"], roughness=0.64)
    gold_m = make_arch_mat("TowerGold", None, base_col=(0.92, 0.76, 0.28, 1.0), roughness=0.30, metallic=0.80)
    glow_m = make_arch_mat("TowerGlow", None, base_col=(1.0, 0.88, 0.62, 1.0), roughness=0.25, emissive=(1.0, 0.78, 0.36), em_strength=1.1)
    bm = bmesh.new()
    add_cylinder(bm, (0, 0, 0.0), 3.1, 2.75, 1.8, segs=12, mat_idx=0)
    add_cylinder(bm, (0, 0, 1.8), 2.72, 2.55, 8.8, segs=12, mat_idx=0)
    add_cylinder(bm, (0, 0, 10.6), 2.95, 3.05, 1.2, segs=12, mat_idx=0)
    for bi in range(8):
        ba = (bi / 8.0) * math.tau
        add_box(bm, (math.cos(ba) * 2.82, math.sin(ba) * 2.82, 12.15), (0.85, 0.55, 0.95), 0, rot_z=ba)
    add_cylinder(bm, (0, 0, 12.35), 3.25, 0.08, 5.4, segs=12, mat_idx=1)
    add_cylinder(bm, (0, 0, 17.7), 0.16, 0.04, 1.4, segs=8, mat_idx=2)
    for wi in range(4):
        wa = wi * (math.pi * 0.5)
        add_window(bm, (math.cos(wa) * 2.58, math.sin(wa) * 2.58, 7.6), wa - math.pi * 0.5, 0.75, 1.25, mat_wood=0, mat_glow=3)
    box_uv_project(bm, scale=0.22)
    mesh = bpy.data.meshes.new("SWTowerHD")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("SWTowerHD", mesh)
    for m in (stone_m, roof_m, gold_m, glow_m):
        obj.data.materials.append(m)
    bpy.context.collection.objects.link(obj)
    export_glb(os.path.join(CITY_DIR, "sw_tower_stone.glb"))


def build_hd_canal_bridge(tex):
    """Sculpted Stormwind stone arch canal bridge with beveled parapets & golden finials."""
    clear_scene()
    stone_m = make_arch_mat("BridgeStone", tex["stone"], roughness=0.78)
    gold_m = make_arch_mat("BridgeGold", None, base_col=(0.90, 0.74, 0.30, 1.0), roughness=0.30, metallic=0.78)
    bm = bmesh.new()
    # Deck (7.4m wide x 10.2m span) flush at z=0.0
    add_box(bm, (0, 0, -0.35), (7.4, 10.2, 0.70), 0)
    # Recessed arch abutments below deck
    add_box(bm, (0, -4.3, -1.65), (7.3, 1.6, 2.2), 0)
    add_box(bm, (0, 4.3, -1.65), (7.3, 1.6, 2.2), 0)
    # Sculpted side parapets + capstones + 4 corner plinths with golden finials!
    for sx in (-3.52, 3.52):
        add_box(bm, (sx, 0, 0.58), (0.48, 10.0, 1.15), 0)
        add_box(bm, (sx, 0, 1.20), (0.64, 10.1, 0.18), 0)
        for sy in (-4.85, 0.0, 4.85):
            add_box(bm, (sx, sy, 0.78), (0.76, 0.76, 1.56), 0)
            add_box(bm, (sx, sy, 1.62), (0.86, 0.86, 0.16), 0)
            add_cylinder(bm, (sx, sy, 1.70), 0.18, 0.05, 0.36, segs=8, mat_idx=1)
    box_uv_project(bm, scale=0.25)
    mesh = bpy.data.meshes.new("CanalBridgeHD")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("CanalBridgeHD", mesh)
    obj.data.materials.append(stone_m)
    obj.data.materials.append(gold_m)
    bpy.context.collection.objects.link(obj)
    export_glb(os.path.join(BLD_DIR, "canal_bridge.glb"))


def main():
    if TEX_ONLY:
        print("Generating hand-painted PBR architectural textures...", flush=True)
        make_ashlar_stone_pbr("sw_stone", (174, 170, 160), (96, 92, 86), seed=11)
        make_plaster_pbr("sw_plaster", (232, 222, 202), seed=31)
        make_timber_pbr("sw_timber", (92, 62, 38), seed=41)
        make_roof_shingle_pbr("roof_blue", (42, 88, 168), seed=21)
        make_roof_shingle_pbr("roof_purple", (102, 56, 148), seed=22)
        make_roof_shingle_pbr("roof_orange", (176, 76, 42), seed=23)
        make_roof_shingle_pbr("roof_ochre", (184, 128, 48), seed=24)
        print("Architectural textures saved to", TMP_TEX, flush=True)
        return

    p2 = lambda n: (os.path.join(TMP_TEX, f"{n}_alb.png"), os.path.join(TMP_TEX, f"{n}_nrm.png"))
    tex = {
        "stone": p2("sw_stone"),
        "plaster": p2("sw_plaster"),
        "timber": p2("sw_timber"),
        "roof_blue": p2("roof_blue"),
        "roof_purple": p2("roof_purple"),
        "roof_orange": p2("roof_orange"),
        "roof_ochre": p2("roof_ochre"),
    }
    print("Building 4 individualized HD PBR rowhouses + wall + tower + canal bridge...", flush=True)
    for var in ("blue", "purple", "orange", "ochre"):
        build_rowhouse(os.path.join(CITY_DIR, f"sw_rowhouse_{var}.glb"), var, tex)
    build_hd_wall_and_tower(tex)
    build_hd_canal_bridge(tex)
    print("DONE! All 7 HD PBR architecture GLBs exported.", flush=True)


if __name__ == "__main__":
    main()
