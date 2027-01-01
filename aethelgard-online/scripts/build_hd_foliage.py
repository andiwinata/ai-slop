"""
Blender 4.0.2 Stylized-HD PBR Tree & Foliage Generator (UE4 Elwynn Forest Style)
Generates sculpted high-detail trees, gnarled trunks with root flares, 2-tier forked
branches, curved 3D leaf-cluster canopies, lush bushes/ferns, and 512x512 Albedo +
Normal + Roughness PBR maps packed into GLB files.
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
    from mathutils import Vector, Matrix, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TREE_DIR = os.path.join(ROOT, "assets", "blender", "trees")
FLORA_DIR = os.path.join(ROOT, "assets", "blender", "flora")
TMP_TEX = os.path.join(tempfile.gettempdir(), "wow_hd_foliage_tex")
os.makedirs(TREE_DIR, exist_ok=True)
os.makedirs(FLORA_DIR, exist_ok=True)
os.makedirs(TMP_TEX, exist_ok=True)


# -------------------------------------------------------------------------
# 1. PROCEDURAL HAND-PAINTED PBR TEXTURE GENERATORS (ALBEDO + NORMAL + ROUGH)
# -------------------------------------------------------------------------
def height_img_to_normal(h_img, strength=3.2):
    """Convert grayscale PIL Image [0..255] into tangent-space RGB normal map."""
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


def make_bark_pbr(name, base_rgb=(88, 62, 42), ridge_rgb=(126, 94, 66), moss_strength=0.35, seed=11):
    S = 512
    rng = random.Random(seed)
    n_lo = Image.frombytes("L", (64, 64), bytes(rng.randint(0, 255) for _ in range(64 * 64))).resize((S, S), Image.BICUBIC)
    m_lo = Image.frombytes("L", (32, 32), bytes(rng.randint(0, 255) for _ in range(32 * 32))).resize((S, S), Image.BICUBIC)
    n_px = n_lo.tobytes()
    m_px = m_lo.tobytes()

    alb = bytearray(S * S * 3)
    h_buf = bytearray(S * S)
    r_buf = bytearray(S * S)
    br, bg, bb = base_rgb
    rr, rg, rb = ridge_rgb
    for y in range(S):
        yy = y / S
        wob_y = math.sin(yy * math.pi * 6.0 + seed) * 0.035
        row = y * S
        for x in range(S):
            xx = x / S
            u = xx + wob_y + math.sin(yy * math.pi * 14.0 + xx * math.pi * 4.0) * 0.015
            f1 = math.sin(u * math.pi * 22.0) * 0.5 + 0.5
            f2 = math.sin(u * math.pi * 46.0 + yy * math.pi * 8.0) * 0.5 + 0.5
            cr = math.sin(yy * math.pi * 32.0 + u * math.pi * 10.0) * 0.5 + 0.5
            nv = n_px[row + x] / 255.0
            h = max(0.0, min(1.0, f1 * 0.52 + f2 * 0.25 + cr * 0.08 + nv * 0.25))
            hr = h ** 0.85
            c0 = br + (rr - br) * hr
            c1 = bg + (rg - bg) * hr
            c2 = bb + (rb - bb) * hr
            if moss_strength > 0:
                mm = max(0.0, min(1.0, (m_px[row + x] / 255.0 - 0.55) * 3.5)) * (1.0 - h * 0.5) * moss_strength
                c0 = c0 * (1.0 - mm) + 58.0 * mm
                c1 = c1 * (1.0 - mm) + 96.0 * mm
                c2 = c2 * (1.0 - mm) + 42.0 * mm
            idx = (row + x) * 3
            alb[idx] = max(0, min(255, int(c0)))
            alb[idx + 1] = max(0, min(255, int(c1)))
            alb[idx + 2] = max(0, min(255, int(c2)))
            h_buf[row + x] = int(h * 255.0)
            r_buf[row + x] = max(110, min(245, int((0.92 - h * 0.24) * 255.0)))

    alb_p = os.path.join(TMP_TEX, f"{name}_alb.png")
    nrm_p = os.path.join(TMP_TEX, f"{name}_nrm.png")
    rgh_p = os.path.join(TMP_TEX, f"{name}_rgh.png")
    Image.frombytes("RGB", (S, S), bytes(alb)).save(alb_p, optimize=True)
    height_img_to_normal(Image.frombytes("L", (S, S), bytes(h_buf)), strength=5.0).save(nrm_p, optimize=True)
    Image.frombytes("L", (S, S), bytes(r_buf)).save(rgh_p, optimize=True)
    return alb_p, nrm_p, rgh_p


def make_leaf_cluster_pbr(name, palette, n_leaves=68, leaf_shape="oak", accent=None, seed=42):
    """Create a rich, hand-painted alpha-cutout botanical leaf cluster + matching normal map."""
    S = 512
    rng = random.Random(seed)
    alb = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    hmap = Image.new("L", (S, S), 0)
    da = ImageDraw.Draw(alb)
    dh = ImageDraw.Draw(hmap)

    cx, cy = S * 0.5, S * 0.52
    # Subtle woody twigs radiating through the cluster
    for _ in range(5):
        ang = rng.uniform(0, math.tau)
        r_end = rng.uniform(S * 0.26, S * 0.42)
        da.line([(cx, cy), (cx + math.cos(ang) * r_end, cy + math.sin(ang) * r_end)],
                fill=(78, 54, 34, 255), width=6)

    for i in range(n_leaves):
        # Concentric ring distribution: darker deeper leaves first, bright sunlit outer leaves last
        t = i / max(1, n_leaves - 1)
        rad = rng.uniform(0.05, 0.40) * S * (0.55 + 0.50 * t)
        ang = rng.uniform(0, math.tau)
        lx = cx + math.cos(ang) * rad
        ly = cy + math.sin(ang) * rad
        lrot = ang + rng.uniform(-0.7, 0.7)
        c_base = palette[min(len(palette) - 1, int(t * len(palette)))]
        shade = 0.76 + 0.36 * t + rng.uniform(-0.06, 0.06)
        col = tuple(int(max(0, min(255, c * shade))) for c in c_base) + (255,)
        vein_col = tuple(int(max(0, min(255, c * (shade + 0.18)))) for c in c_base) + (255,)
        h_val = int(95 + 150 * t)

        if leaf_shape == "pine":
            length = rng.uniform(54, 92)
            width = rng.uniform(11, 18)
            pts = []
            for k in range(8):
                u = (k / 7.0) * 2.0 - 1.0
                w = math.sin(k / 7.0 * math.pi) * width
                px = lx + math.cos(lrot) * (u * length * 0.5) - math.sin(lrot) * w
                py = ly + math.sin(lrot) * (u * length * 0.5) + math.cos(lrot) * w
                pts.append((px, py))
            for k in range(7, -1, -1):
                u = (k / 7.0) * 2.0 - 1.0
                w = -math.sin(k / 7.0 * math.pi) * width
                px = lx + math.cos(lrot) * (u * length * 0.5) - math.sin(lrot) * w
                py = ly + math.sin(lrot) * (u * length * 0.5) + math.cos(lrot) * w
                pts.append((px, py))
            da.polygon(pts, fill=col)
            dh.polygon(pts, fill=h_val)
            # Crisp needle highlight rib
            x0 = lx - math.cos(lrot) * length * 0.42
            y0 = ly - math.sin(lrot) * length * 0.42
            x1 = lx + math.cos(lrot) * length * 0.42
            y1 = ly + math.sin(lrot) * length * 0.42
            da.line([(x0, y0), (x1, y1)], fill=vein_col, width=2)
        else:
            # Painterly broad leaf / cherry blossom / berry leaf with pointed tip & central vein
            length = rng.uniform(44, 76) * (0.95 if leaf_shape == "berry" else 1.08)
            width = length * (0.58 if leaf_shape == "cherry" else 0.50)
            pts = []
            steps = 10
            for k in range(steps + 1):
                u = k / steps
                # Pointed oval with slight lobed wave for oak
                lobe = 1.0 + (0.14 * math.sin(u * math.pi * 5.0) if leaf_shape == "oak" else 0.0)
                w = math.sin(u * math.pi) * width * 0.5 * lobe
                along = (u - 0.5) * length
                pts.append((lx + math.cos(lrot) * along - math.sin(lrot) * w,
                            ly + math.sin(lrot) * along + math.cos(lrot) * w))
            for k in range(steps, -1, -1):
                u = k / steps
                lobe = 1.0 + (0.14 * math.sin(u * math.pi * 5.0) if leaf_shape == "oak" else 0.0)
                w = -math.sin(u * math.pi) * width * 0.5 * lobe
                along = (u - 0.5) * length
                pts.append((lx + math.cos(lrot) * along - math.sin(lrot) * w,
                            ly + math.sin(lrot) * along + math.cos(lrot) * w))
            da.polygon(pts, fill=col)
            dh.polygon(pts, fill=h_val)
            x0 = lx - math.cos(lrot) * length * 0.40
            y0 = ly - math.sin(lrot) * length * 0.40
            x1 = lx + math.cos(lrot) * length * 0.36
            y1 = ly + math.sin(lrot) * length * 0.36
            da.line([(x0, y0), (x1, y1)], fill=vein_col, width=2)

    # Optional berries, apples, flowers, or snow flecks
    if accent == "berry":
        for _ in range(28):
            ang = rng.uniform(0, math.tau)
            r = rng.uniform(0.08, 0.36) * S
            bx, by = cx + math.cos(ang) * r, cy + math.sin(ang) * r
            br = rng.uniform(7, 11)
            bcol = rng.choice([(220, 38, 48, 255), (195, 28, 65, 255), (242, 74, 62, 255)])
            da.ellipse((bx - br, by - br, bx + br, by + br), fill=bcol)
            da.ellipse((bx - br * 0.4, by - br * 0.5, bx + br * 0.1, by), fill=(255, 190, 185, 255))
            dh.ellipse((bx - br, by - br, bx + br, by + br), fill=255)
    elif accent == "flower":
        for _ in range(24):
            ang = rng.uniform(0, math.tau)
            r = rng.uniform(0.08, 0.38) * S
            fx, fy = cx + math.cos(ang) * r, cy + math.sin(ang) * r
            fcol = rng.choice([(252, 214, 72, 255), (248, 128, 168, 255), (146, 188, 255, 255), (255, 246, 224, 255)])
            for p in range(5):
                pa = p * (math.tau / 5.0)
                px, py = fx + math.cos(pa) * 9, fy + math.sin(pa) * 9
                da.ellipse((px - 6, py - 6, px + 6, py + 6), fill=fcol)
                dh.ellipse((px - 6, py - 6, px + 6, py + 6), fill=245)
            da.ellipse((fx - 4, fy - 4, fx + 4, fy + 4), fill=(245, 158, 11, 255))
    elif accent == "snow":
        for _ in range(42):
            ang = rng.uniform(0, math.tau)
            r = rng.uniform(0.04, 0.38) * S
            sx, sy = cx + math.cos(ang) * r, cy + math.sin(ang) * r
            sr = rng.uniform(14, 30)
            da.ellipse((sx - sr, sy - sr * 0.7, sx + sr, sy + sr * 0.7), fill=(238, 246, 255, 255))
            dh.ellipse((sx - sr, sy - sr * 0.7, sx + sr, sy + sr * 0.7), fill=250)

    # Slight blur on heightmap for smooth tangent-space leaf normals
    alb_p = os.path.join(TMP_TEX, f"{name}_alb.png")
    nrm_p = os.path.join(TMP_TEX, f"{name}_nrm.png")
    alb.save(alb_p, optimize=True)
    height_img_to_normal(hmap.filter(ImageFilter.GaussianBlur(radius=2.0)), strength=3.6).save(nrm_p, optimize=True)
    return alb_p, nrm_p


def make_fern_pbr(name="fern_frond", seed=77):
    S = 512
    alb = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    hmap = Image.new("L", (S, S), 0)
    da = ImageDraw.Draw(alb)
    dh = ImageDraw.Draw(hmap)
    # Central stalk from bottom (S*0.95) to tip (S*0.06)
    da.line([(S * 0.5, S * 0.96), (S * 0.5, S * 0.08)], fill=(62, 112, 42, 255), width=7)
    dh.line([(S * 0.5, S * 0.96), (S * 0.5, S * 0.08)], fill=220, width=7)
    pairs = 15
    for i in range(pairs):
        t = i / (pairs - 1)
        y = S * (0.88 - t * 0.76)
        span = S * 0.40 * math.sin((0.12 + t * 0.85) * math.pi)
        w = max(8, 18 * (1.0 - t * 0.45))
        g_col = (int(56 + 44 * t), int(124 + 58 * t), int(38 + 26 * t), 255)
        for side in (-1, 1):
            pts = [
                (S * 0.5, y - w * 0.4),
                (S * 0.5 + side * span * 0.55, y - w * 0.95 - t * 8),
                (S * 0.5 + side * span, y - t * 18),
                (S * 0.5 + side * span * 0.55, y + w * 0.45 - t * 8),
                (S * 0.5, y + w * 0.4),
            ]
            da.polygon(pts, fill=g_col)
            dh.polygon(pts, fill=int(140 + 95 * t))
    alb_p = os.path.join(TMP_TEX, f"{name}_alb.png")
    nrm_p = os.path.join(TMP_TEX, f"{name}_nrm.png")
    alb.save(alb_p, optimize=True)
    height_img_to_normal(hmap.filter(ImageFilter.GaussianBlur(radius=1.5)), strength=3.0).save(nrm_p, optimize=True)
    return alb_p, nrm_p


# -------------------------------------------------------------------------
# 2. BLENDER SCENE & PBR MATERIAL HELPERS
# -------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, alb_p, nrm_p=None, rgh_p=None, alpha_clip=False, roughness=0.78):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.28

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    img_alb = bpy.data.images.load(alb_p, check_existing=True)
    img_alb.pack()
    tex_alb.image = img_alb
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    if alpha_clip:
        nt.links.new(tex_alb.outputs["Alpha"], bsdf.inputs["Alpha"])
        mat.blend_method = "CLIP"
        mat.alpha_threshold = 0.38
        mat.use_backface_culling = False

    if nrm_p:
        tex_nrm = nt.nodes.new("ShaderNodeTexImage")
        img_nrm = bpy.data.images.load(nrm_p, check_existing=True)
        img_nrm.colorspace_settings.name = "Non-Color"
        img_nrm.pack()
        tex_nrm.image = img_nrm
        nrm_node = nt.nodes.new("ShaderNodeNormalMap")
        nrm_node.inputs["Strength"].default_value = 0.85
        nt.links.new(tex_nrm.outputs["Color"], nrm_node.inputs["Color"])
        nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

    if rgh_p:
        tex_rgh = nt.nodes.new("ShaderNodeTexImage")
        img_rgh = bpy.data.images.load(rgh_p, check_existing=True)
        img_rgh.colorspace_settings.name = "Non-Color"
        img_rgh.pack()
        tex_rgh.image = img_rgh
        nt.links.new(tex_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    return mat


def add_curved_tube(bm, uv_layer, points, radii, segs=10, u_scale=1.0, v_scale=0.35, rng=None, noise_amp=0.04):
    """Build a smooth, organic UV-mapped branch or trunk tube along a 3D polyline."""
    rings = []
    v_acc = 0.0
    for i, (pt, rad) in enumerate(zip(points, radii)):
        if i > 0:
            v_acc += (pt - points[i - 1]).length * v_scale
        if i == 0:
            tang = (points[1] - points[0]).normalized()
        elif i == len(points) - 1:
            tang = (points[-1] - points[-2]).normalized()
        else:
            tang = (points[i + 1] - points[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tang.z) < 0.92 else Vector((1, 0, 0))
        right = tang.cross(up).normalized()
        fwd = right.cross(tang).normalized()
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            flute = 1.0 + (0.14 * math.sin(a * 5.0) if i == 0 else 0.0)
            n = (rng.uniform(-noise_amp, noise_amp) if rng else 0.0)
            r_eff = max(0.03, rad * flute * (1.0 + n))
            pos = pt + (right * math.cos(a) + fwd * math.sin(a)) * r_eff
            ring.append(bm.verts.new(pos))
        rings.append((ring, v_acc))

    for i in range(len(rings) - 1):
        r0, v0 = rings[i]
        r1, v1 = rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            u0 = (s / segs) * u_scale
            u1 = ((s + 1) / segs) * u_scale
            try:
                f = bm.faces.new([r0[s], r0[sn], r1[sn], r1[s]])
                f.smooth = True
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass


def add_curved_leaf_card(bm, uv_layer, center, rot_euler, size_x, size_y, dome=0.22):
    """Build a 3x3 curved 3D leaf-cluster billow (never a flat plane!) with full UV mapping."""
    mat = Matrix.Translation(center) @ rot_euler.to_matrix().to_4x4()
    grid = []
    for iy in range(3):
        row = []
        v = iy / 2.0
        for ix in range(3):
            u = ix / 2.0
            lx = (u - 0.5) * size_x
            ly = (v - 0.5) * size_y
            # Curved dome bulge so foliage looks volumetric from every camera angle!
            r2 = (u - 0.5) ** 2 + (v - 0.5) ** 2
            lz = (0.25 - r2) * dome * max(size_x, size_y)
            row.append(bm.verts.new(mat @ Vector((lx, ly, lz))))
        grid.append(row)

    for iy in range(2):
        for ix in range(2):
            v00, v10 = grid[iy][ix], grid[iy][ix + 1]
            v11, v01 = grid[iy + 1][ix + 1], grid[iy + 1][ix]
            f = bm.faces.new([v00, v10, v11, v01])
            f.smooth = True
            uvs = [(ix / 2.0, iy / 2.0), ((ix + 1) / 2.0, iy / 2.0),
                   ((ix + 1) / 2.0, (iy + 1) / 2.0), (ix / 2.0, (iy + 1) / 2.0)]
            for lp, uv in zip(f.loops, uvs):
                lp[uv_layer].uv = uv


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
# 3. HIGH-POLY SCULPTED WOW TREES & FLORA BUILDERS
# -------------------------------------------------------------------------
def build_gnarled_oak(out_path, bark_pbr, leaf_pbr, height=8.6, spread=4.8,
                      n_boughs=6, card_sz=2.95, cards_per_tip=7, seed=101, fruits=False):
    clear_scene()
    rng = random.Random(seed)
    bark_mat = make_pbr_mat("OakBark", *bark_pbr, alpha_clip=False, roughness=0.86)
    leaf_mat = make_pbr_mat("OakLeaf", leaf_pbr[0], leaf_pbr[1], alpha_clip=True, roughness=0.72)

    # 1. Sculpted Trunk + Root Buttresses + 2-Tier Forked Branches
    bm_w = bmesh.new()
    uv_w = bm_w.loops.layers.uv.new("UVMap")
    lean_x, lean_y = rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35)
    trunk_pts = [
        Vector((0, 0, -0.15)),
        Vector((lean_x * 0.2, lean_y * 0.2, height * 0.14)),
        Vector((lean_x * 0.55, lean_y * 0.45, height * 0.34)),
        Vector((lean_x * 0.85, lean_y * 0.75, height * 0.54)),
        Vector((lean_x * 0.65, lean_y * 0.90, height * 0.70)),
    ]
    trunk_r = [0.76, 0.54, 0.44, 0.34, 0.22]
    add_curved_tube(bm_w, uv_w, trunk_pts, trunk_r, segs=12, u_scale=2.0, v_scale=0.35, rng=rng, noise_amp=0.05)

    # 5 Organic Root Buttresses gripping the earth
    for ri in range(5):
        ra = (ri / 5.0) * math.tau + rng.uniform(-0.25, 0.25)
        r_pts = [
            Vector((math.cos(ra) * 0.28, math.sin(ra) * 0.28, height * 0.13)),
            Vector((math.cos(ra) * 0.72, math.sin(ra) * 0.72, 0.24)),
            Vector((math.cos(ra) * 1.18, math.sin(ra) * 1.18, -0.12)),
        ]
        add_curved_tube(bm_w, uv_w, r_pts, [0.28, 0.19, 0.08], segs=7, u_scale=1.0, v_scale=0.5, rng=rng)

    canopy_tips = [trunk_pts[-1] + Vector((0, 0, height * 0.18))]
    for bi in range(n_boughs):
        ba = (bi / n_boughs) * math.tau + rng.uniform(-0.22, 0.22)
        start_z = height * rng.uniform(0.42, 0.66)
        b_start = Vector((lean_x * 0.7, lean_y * 0.7, start_z))
        b_len = spread * rng.uniform(0.68, 1.05)
        b_mid = b_start + Vector((math.cos(ba) * b_len * 0.52, math.sin(ba) * b_len * 0.52, b_len * rng.uniform(0.28, 0.44)))
        b_end = b_start + Vector((math.cos(ba) * b_len, math.sin(ba) * b_len, b_len * rng.uniform(0.42, 0.62)))
        add_curved_tube(bm_w, uv_w, [b_start, b_mid, b_end], [0.23, 0.14, 0.07], segs=8, u_scale=1.0, v_scale=0.45, rng=rng)
        canopy_tips.append(b_end)

        # Secondary forked sub-branch!
        for sub_side in (-1, 1):
            sa = ba + sub_side * rng.uniform(0.42, 0.68)
            s_len = b_len * rng.uniform(0.42, 0.58)
            s_end = b_mid + Vector((math.cos(sa) * s_len, math.sin(sa) * s_len, s_len * rng.uniform(0.22, 0.48)))
            add_curved_tube(bm_w, uv_w, [b_mid, s_end], [0.12, 0.05], segs=6, u_scale=1.0, v_scale=0.5, rng=rng)
            canopy_tips.append(s_end)

    wood_mesh = bpy.data.meshes.new("WoodMesh")
    bm_w.to_mesh(wood_mesh)
    bm_w.free()
    wood_obj = bpy.data.objects.new("OakTrunk", wood_mesh)
    wood_obj.data.materials.append(bark_mat)
    bpy.context.collection.objects.link(wood_obj)

    # 2. Lush Volumetric Curved Leaf-Cluster Canopy!
    bm_l = bmesh.new()
    uv_l = bm_l.loops.layers.uv.new("UVMap")
    for ti, tip in enumerate(canopy_tips):
        n_c = cards_per_tip if ti > 0 else cards_per_tip + 4
        for ci in range(n_c):
            ca = (ci / n_c) * math.tau + rng.uniform(-0.3, 0.3)
            off = Vector((math.cos(ca) * rng.uniform(0.35, 1.35),
                          math.sin(ca) * rng.uniform(0.35, 1.35),
                          rng.uniform(-0.45, 0.95)))
            pos = tip + off
            rot = Euler((rng.uniform(0.25, 1.25), rng.uniform(-0.55, 0.55), ca + rng.uniform(-0.5, 0.5)), "XYZ")
            sc = card_sz * rng.uniform(0.78, 1.18)
            add_curved_leaf_card(bm_l, uv_l, pos, rot, sc, sc * rng.uniform(0.85, 1.12), dome=0.28)

    leaf_mesh = bpy.data.meshes.new("LeafMesh")
    bm_l.to_mesh(leaf_mesh)
    bm_l.free()
    leaf_obj = bpy.data.objects.new("OakLeaves", leaf_mesh)
    leaf_obj.data.materials.append(leaf_mat)
    bpy.context.collection.objects.link(leaf_obj)

    # Optional sculpted bright red apples on Orchard Trees!
    if fruits:
        apple_mat = bpy.data.materials.new("AppleRed")
        apple_mat.use_nodes = True
        bsdf = apple_mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (0.78, 0.08, 0.06, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.25
        bm_f = bmesh.new()
        for tip in canopy_tips[1:9]:
            for _ in range(2):
                pos = tip + Vector((rng.uniform(-0.9, 0.9), rng.uniform(-0.9, 0.9), rng.uniform(-0.7, 0.1)))
                bmesh.ops.create_icosphere(bm_f, subdivisions=1, radius=0.16, matrix=Matrix.Translation(pos))
        f_mesh = bpy.data.meshes.new("FruitMesh")
        bm_f.to_mesh(f_mesh)
        bm_f.free()
        f_obj = bpy.data.objects.new("OrchardApples", f_mesh)
        f_obj.data.materials.append(apple_mat)
        bpy.context.collection.objects.link(f_obj)

    export_glb(out_path)


def build_alpine_pine(out_path, bark_pbr, bough_pbr, height=11.4, base_r=3.6, seed=202):
    clear_scene()
    rng = random.Random(seed)
    bark_mat = make_pbr_mat("PineBark", *bark_pbr, alpha_clip=False, roughness=0.88)
    leaf_mat = make_pbr_mat("PineBough", bough_pbr[0], bough_pbr[1], alpha_clip=True, roughness=0.74)

    bm_w = bmesh.new()
    uv_w = bm_w.loops.layers.uv.new("UVMap")
    pts = [Vector((rng.uniform(-0.1, 0.1) * i, rng.uniform(-0.1, 0.1) * i, (i / 5.0) * height - 0.15)) for i in range(6)]
    rads = [0.56, 0.40, 0.30, 0.22, 0.13, 0.05]
    add_curved_tube(bm_w, uv_w, pts, rads, segs=10, u_scale=1.5, v_scale=0.32, rng=rng)
    wood_mesh = bpy.data.meshes.new("PineWood")
    bm_w.to_mesh(wood_mesh)
    bm_w.free()
    wood_obj = bpy.data.objects.new("PineTrunk", wood_mesh)
    wood_obj.data.materials.append(bark_mat)
    bpy.context.collection.objects.link(wood_obj)

    bm_l = bmesh.new()
    uv_l = bm_l.loops.layers.uv.new("UVMap")
    tiers = 8
    for ti in range(tiers):
        u = ti / (tiers - 1)
        z = height * (0.20 + u * 0.74)
        ring_r = base_r * (1.0 - u * 0.76)
        n_b = max(4, int(9 - u * 4))
        for bi in range(n_b):
            ba = (bi / n_b) * math.tau + ti * 0.55 + rng.uniform(-0.15, 0.15)
            pos = Vector((math.cos(ba) * ring_r * 0.54, math.sin(ba) * ring_r * 0.54, z))
            # Drooping layered evergreen bough cards
            rot = Euler((0.46 + u * 0.18 + rng.uniform(-0.08, 0.08), rng.uniform(-0.15, 0.15), ba - math.pi * 0.5), "XYZ")
            sc_x = ring_r * rng.uniform(0.88, 1.12)
            sc_y = ring_r * rng.uniform(0.95, 1.25)
            add_curved_leaf_card(bm_l, uv_l, pos, rot, sc_x, sc_y, dome=0.22)
    # Crown spire cards
    for ci in range(3):
        ca = ci * (math.tau / 3.0)
        add_curved_leaf_card(bm_l, uv_l, Vector((0, 0, height * 0.96)), Euler((1.25, 0, ca), "XYZ"), 1.6, 2.2, dome=0.18)

    leaf_mesh = bpy.data.meshes.new("PineNeedles")
    bm_l.to_mesh(leaf_mesh)
    bm_l.free()
    leaf_obj = bpy.data.objects.new("PineBoughs", leaf_mesh)
    leaf_obj.data.materials.append(leaf_mat)
    bpy.context.collection.objects.link(leaf_obj)
    export_glb(out_path)


def build_lush_bush(out_path, leaf_pbr, radius=1.25, height=1.15, n_cards=20, seed=303):
    clear_scene()
    rng = random.Random(seed)
    leaf_mat = make_pbr_mat("BushLeaf", leaf_pbr[0], leaf_pbr[1], alpha_clip=True, roughness=0.72)

    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    for i in range(n_cards):
        t = i / n_cards
        a = i * 2.39996 + rng.uniform(-0.2, 0.2)  # Golden-angle spiral for full 360° volumetric coverage!
        r = radius * (0.15 + 0.55 * math.sqrt(t))
        z = height * (0.28 + 0.52 * (1.0 - t * 0.65))
        pos = Vector((math.cos(a) * r, math.sin(a) * r, z))
        rot = Euler((rng.uniform(0.35, 1.35), rng.uniform(-0.4, 0.4), a), "XYZ")
        sc = radius * rng.uniform(0.85, 1.22)
        add_curved_leaf_card(bm, uv, pos, rot, sc, sc * 0.92, dome=0.30)

    mesh = bpy.data.meshes.new("BushMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("LushBush", mesh)
    obj.data.materials.append(leaf_mat)
    bpy.context.collection.objects.link(obj)
    export_glb(out_path)


def build_arching_fern(out_path, fern_pbr, n_fronds=14, seed=404):
    clear_scene()
    rng = random.Random(seed)
    fern_mat = make_pbr_mat("FernLeaf", fern_pbr[0], fern_pbr[1], alpha_clip=True, roughness=0.70)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    for i in range(n_fronds):
        layer = 0 if i < 6 else 1
        a = (i / n_fronds) * math.tau + rng.uniform(-0.18, 0.18)
        length = rng.uniform(1.05, 1.55) * (0.78 if layer == 0 else 1.05)
        width = length * 0.46
        pitch = 0.55 if layer == 0 else 0.95
        segs = 5
        rows = []
        for s in range(segs + 1):
            u = s / segs
            # Graceful parabolic fern arch!
            dist = u * length
            z = math.sin(u * math.pi * 0.72) * (0.75 if layer == 0 else 0.52) + 0.04
            w_half = width * 0.5 * (0.35 + 0.65 * math.sin(u * math.pi))
            ca, sa = math.cos(a), math.sin(a)
            p_l = Vector((ca * dist - sa * w_half, sa * dist + ca * w_half, z))
            p_r = Vector((ca * dist + sa * w_half, sa * dist - ca * w_half, z))
            rows.append((bm.verts.new(p_l), bm.verts.new(p_r), u))
        for s in range(segs):
            l0, r0, u0 = rows[s]
            l1, r1, u1 = rows[s + 1]
            f = bm.faces.new([l0, r0, r1, l1])
            f.smooth = True
            f.loops[0][uv].uv = (0.0, 1.0 - u0)
            f.loops[1][uv].uv = (1.0, 1.0 - u0)
            f.loops[2][uv].uv = (1.0, 1.0 - u1)
            f.loops[3][uv].uv = (0.0, 1.0 - u1)

    mesh = bpy.data.meshes.new("FernMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("ArchingFern", mesh)
    obj.data.materials.append(fern_mat)
    bpy.context.collection.objects.link(obj)
    export_glb(out_path)


def build_mossy_log(out_path, bark_pbr, seed=505):
    clear_scene()
    rng = random.Random(seed)
    bark_mat = make_pbr_mat("LogBark", *bark_pbr, alpha_clip=False, roughness=0.88)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    pts = [Vector((-1.6, 0.0, 0.24)), Vector((-0.5, 0.12, 0.28)), Vector((0.6, -0.06, 0.26)), Vector((1.7, 0.08, 0.21))]
    rads = [0.36, 0.33, 0.30, 0.25]
    add_curved_tube(bm, uv, pts, rads, segs=12, u_scale=1.5, v_scale=0.5, rng=rng, noise_amp=0.06)
    # Broken branch stub
    add_curved_tube(bm, uv, [Vector((0.2, 0.0, 0.32)), Vector((0.55, 0.38, 0.72))], [0.14, 0.07], segs=7, rng=rng)
    mesh = bpy.data.meshes.new("LogMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("MossyLog", mesh)
    obj.data.materials.append(bark_mat)
    bpy.context.collection.objects.link(obj)
    export_glb(out_path)


def main():
    if TEX_ONLY:
        print("Generating hand-painted PBR bark & foliage texture sets...", flush=True)
        make_bark_pbr("oak_bark", (84, 58, 38), (128, 95, 64), moss_strength=0.40, seed=11)
        make_bark_pbr("pine_bark", (72, 48, 34), (110, 76, 52), moss_strength=0.20, seed=22)
        make_bark_pbr("cherry_bark", (92, 62, 56), (132, 92, 82), moss_strength=0.12, seed=33)
        make_leaf_cluster_pbr("oak_leaf", [(34, 82, 26), (52, 118, 34), (82, 152, 44), (126, 178, 56)], n_leaves=72, leaf_shape="oak", seed=101)
        make_leaf_cluster_pbr("oak_leaf_b", [(28, 76, 30), (46, 112, 40), (74, 146, 48), (112, 172, 60)], n_leaves=72, leaf_shape="oak", seed=102)
        make_leaf_cluster_pbr("autumn_leaf", [(148, 52, 18), (192, 94, 24), (224, 146, 34), (244, 192, 56)], n_leaves=70, leaf_shape="oak", seed=103)
        make_leaf_cluster_pbr("cherry_leaf", [(206, 102, 138), (235, 144, 176), (250, 186, 208), (255, 224, 236)], n_leaves=76, leaf_shape="cherry", seed=104)
        make_leaf_cluster_pbr("orchard_leaf", [(40, 94, 28), (64, 132, 38), (96, 162, 48), (138, 186, 62)], n_leaves=70, leaf_shape="oak", seed=105)
        make_leaf_cluster_pbr("pine_bough", [(22, 56, 32), (34, 82, 44), (52, 108, 56), (72, 128, 66)], n_leaves=82, leaf_shape="pine", seed=106)
        make_leaf_cluster_pbr("snow_bough", [(26, 60, 42), (42, 84, 58), (64, 108, 78)], n_leaves=74, leaf_shape="pine", accent="snow", seed=107)
        make_leaf_cluster_pbr("berry_leaf", [(30, 78, 28), (48, 114, 36), (76, 144, 46)], n_leaves=64, leaf_shape="berry", accent="berry", seed=108)
        make_leaf_cluster_pbr("flower_leaf", [(36, 88, 30), (58, 126, 40), (88, 158, 50)], n_leaves=60, leaf_shape="berry", accent="flower", seed=109)
        make_fern_pbr("fern_frond", seed=110)
        print("Textures saved to", TMP_TEX, flush=True)
        return

    p3 = lambda n: (os.path.join(TMP_TEX, f"{n}_alb.png"), os.path.join(TMP_TEX, f"{n}_nrm.png"), os.path.join(TMP_TEX, f"{n}_rgh.png"))
    p2 = lambda n: (os.path.join(TMP_TEX, f"{n}_alb.png"), os.path.join(TMP_TEX, f"{n}_nrm.png"))
    oak_bark, pine_bark, cherry_bark = p3("oak_bark"), p3("pine_bark"), p3("cherry_bark")
    oak_leaf, oak_leaf_b, autumn_leaf = p2("oak_leaf"), p2("oak_leaf_b"), p2("autumn_leaf")
    cherry_leaf, orchard_leaf = p2("cherry_leaf"), p2("orchard_leaf")
    pine_bough, snow_bough = p2("pine_bough"), p2("snow_bough")
    berry_leaf, flower_leaf, fern_pbr = p2("berry_leaf"), p2("flower_leaf"), p2("fern_frond")

    print("Building sculpted HD Blender trees & flora GLBs...", flush=True)
    build_gnarled_oak(os.path.join(TREE_DIR, "wow_oak_a.glb"), oak_bark, oak_leaf, height=8.8, spread=4.9, n_boughs=6, card_sz=3.05, cards_per_tip=6, seed=1001)
    build_gnarled_oak(os.path.join(TREE_DIR, "wow_oak_b.glb"), oak_bark, oak_leaf_b, height=9.4, spread=4.4, n_boughs=5, card_sz=2.90, cards_per_tip=6, seed=1002)
    build_gnarled_oak(os.path.join(TREE_DIR, "wow_autumn_oak.glb"), oak_bark, autumn_leaf, height=8.4, spread=4.6, n_boughs=6, card_sz=2.95, cards_per_tip=6, seed=1003)
    build_gnarled_oak(os.path.join(TREE_DIR, "wow_orchard_tree.glb"), oak_bark, orchard_leaf, height=6.6, spread=3.8, n_boughs=5, card_sz=2.45, cards_per_tip=6, seed=1004, fruits=True)
    build_gnarled_oak(os.path.join(TREE_DIR, "wow_cherry_tree.glb"), cherry_bark, cherry_leaf, height=7.4, spread=4.4, n_boughs=5, card_sz=2.70, cards_per_tip=6, seed=1005)
    build_alpine_pine(os.path.join(TREE_DIR, "wow_pine.glb"), pine_bark, pine_bough, height=11.6, base_r=3.6, seed=1006)
    build_alpine_pine(os.path.join(TREE_DIR, "wow_snow_pine.glb"), pine_bark, snow_bough, height=11.4, base_r=3.7, seed=1007)

    build_lush_bush(os.path.join(FLORA_DIR, "wow_berry_bush.glb"), berry_leaf, radius=1.28, height=1.18, n_cards=20, seed=2001)
    build_lush_bush(os.path.join(FLORA_DIR, "wow_flower_bush.glb"), flower_leaf, radius=1.24, height=1.08, n_cards=18, seed=2002)
    build_arching_fern(os.path.join(FLORA_DIR, "wow_fern.glb"), fern_pbr, n_fronds=14, seed=2003)
    build_mossy_log(os.path.join(FLORA_DIR, "wow_fallen_log.glb"), oak_bark, seed=2004)
    print("DONE! All 11 HD PBR tree & flora GLBs exported.", flush=True)


if __name__ == "__main__":
    main()
