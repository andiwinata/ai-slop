"""
Blender 4.0.2 Heroic World-of-Warcraft Proportioned RPG Character Generator
Replaces stubby big-head chibi figures with tall, broad-shouldered heroic WoW RPG
archetypes (head ~1/7.5 of height, iconic oversized pauldrons, flowing capes,
metallic PBR armor & glowing class weapons) rigged with a clean 14-bone Armature
and 7 looping keyframed NLA actions matching index.html's AnimationMixer clips:
  Idle_A, Walking_A, Running_A, Melee_1H_Attack_Chop, Spellcast_Shoot, Cheer, Sit_Floor_Idle
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CHAR_DIR = os.path.join(ROOT, "assets", "characters")
os.makedirs(CHAR_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.55, metallic=0.0, emissive=None, em_str=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emissive and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emissive, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_str
    return mat


def add_part_box(bm, center, size, mat_idx, rot=(0, 0, 0)):
    m = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    verts = res["verts"]
    for v in verts:
        for f in v.link_faces:
            f.material_index = mat_idx
    return verts


def add_part_cyl(bm, center, r1, r2, h, segs, mat_idx, rot=(0, 0, 0)):
    m = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h, matrix=m)
    verts = res["verts"]
    for v in verts:
        for f in v.link_faces:
            f.material_index = mat_idx
            f.smooth = True
    return verts


def add_part_sphere(bm, center, scale_xyz, mat_idx, subdiv=2):
    m = Matrix.Translation(center) @ Matrix.Diagonal((scale_xyz[0], scale_xyz[1], scale_xyz[2], 1.0))
    res = bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0, matrix=m)
    verts = res["verts"]
    for v in verts:
        for f in v.link_faces:
            f.material_index = mat_idx
            f.smooth = True
    return verts


def build_hero(out_path, role="Knight"):
    """Build a tall heroic WoW-proportioned character (total height ~2.35m -> ~1.88m at 0.80 scale)."""
    clear_scene()

    # Role-specific WoW PBR palettes
    if role == "Knight":
        c_armor   = (0.62, 0.66, 0.72)  # Polished Stormwind steel
        c_cloth   = (0.10, 0.28, 0.66)  # Royal Alliance blue tabard & cape
        c_trim    = (0.88, 0.72, 0.24)  # Stormwind gold filigree
        c_leather = (0.34, 0.22, 0.14)  # Dark leather boots/belt
        c_skin    = (0.86, 0.68, 0.56)
        c_glow    = (0.38, 0.78, 1.00)  # Holy/Runed blade sheen
        armor_met, armor_rgh = 0.78, 0.32
    elif role == "Mage":
        c_armor   = (0.24, 0.16, 0.52)  # Kirin Tor royal arcane indigo
        c_cloth   = (0.16, 0.38, 0.76)  # Sapphire mage mantle
        c_trim    = (0.94, 0.78, 0.28)  # Arcane gold trim
        c_leather = (0.26, 0.18, 0.30)
        c_skin    = (0.88, 0.72, 0.62)
        c_glow    = (0.55, 0.82, 1.00)  # Glowing arcane staff crystal
        armor_met, armor_rgh = 0.18, 0.62
    elif role == "Ranger":
        c_armor   = (0.18, 0.34, 0.20)  # Elwynn forest green leather
        c_cloth   = (0.12, 0.24, 0.14)  # Hooded ranger cloak
        c_trim    = (0.64, 0.46, 0.24)  # Burnished bronze clasps
        c_leather = (0.32, 0.20, 0.12)
        c_skin    = (0.84, 0.66, 0.54)
        c_glow    = (0.72, 0.92, 0.42)
        armor_met, armor_rgh = 0.22, 0.65
    else:  # Merchant / Dwarven Bruiser
        c_armor   = (0.48, 0.36, 0.26)  # Forged bronze-iron brigandine
        c_cloth   = (0.62, 0.18, 0.14)  # Ironforge crimson tunic/cape
        c_trim    = (0.86, 0.68, 0.24)  # Dwarven gold trim
        c_leather = (0.28, 0.18, 0.12)
        c_skin    = (0.86, 0.66, 0.54)
        c_glow    = (1.00, 0.52, 0.16)  # Molten forge hammer glow
        armor_met, armor_rgh = 0.55, 0.44

    m_armor   = make_mat("Armor",   c_armor,   roughness=armor_rgh, metallic=armor_met)
    m_cloth   = make_mat("Cloth",   c_cloth,   roughness=0.78, metallic=0.05)
    m_trim    = make_mat("Trim",    c_trim,    roughness=0.30, metallic=0.82)
    m_leather = make_mat("Leather", c_leather, roughness=0.72, metallic=0.08)
    m_skin    = make_mat("Skin",    c_skin,    roughness=0.68, metallic=0.0)
    m_glow    = make_mat("Glow",    c_glow,    roughness=0.20, metallic=0.2, emissive=c_glow, em_str=1.6)
    mats = [m_armor, m_cloth, m_trim, m_leather, m_skin, m_glow]

    # 1. Create Clean 14-Bone Heroic Armature (Z-up in Blender -> Y-up in glTF)
    arm_data = bpy.data.armatures.new("HeroRig")
    arm_obj = bpy.data.objects.new("HeroRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    # Heroic proportions: feet at z=0, hips at z=1.08, chest z=1.68, head z=1.96..2.26
    bones_spec = [
        ("Root",      None,        (0, 0, 0.0),     (0, 0, 0.35)),
        ("Hips",      "Root",      (0, 0, 1.06),    (0, 0, 1.24)),
        ("Spine",     "Hips",      (0, 0, 1.24),    (0, 0, 1.54)),
        ("Chest",     "Spine",     (0, 0, 1.54),    (0, 0, 1.84)),
        ("Head",      "Chest",     (0, 0, 1.86),    (0, 0, 2.22)),
        ("Cape",      "Chest",     (0, -0.22, 1.78),(0, -0.34, 0.55)),
        ("UpperArmL", "Chest",     (-0.34, 0, 1.76),(-0.44, 0, 1.38)),
        ("LowerArmL", "UpperArmL", (-0.44, 0, 1.38),(-0.46, 0.06, 1.02)),
        ("UpperArmR", "Chest",     ( 0.34, 0, 1.76),( 0.44, 0, 1.38)),
        ("LowerArmR", "UpperArmR", ( 0.44, 0, 1.38),( 0.46, 0.06, 1.02)),
        ("UpperLegL", "Hips",      (-0.15, 0, 1.04),(-0.16, 0, 0.54)),
        ("LowerLegL", "UpperLegL", (-0.16, 0, 0.54),(-0.16, 0, 0.04)),
        ("UpperLegR", "Hips",      ( 0.15, 0, 1.04),( 0.16, 0, 0.54)),
        ("LowerLegR", "UpperLegR", ( 0.16, 0, 0.54),( 0.16, 0, 0.04)),
    ]
    eb_map = {}
    for bname, parent, head, tail in bones_spec:
        eb = arm_data.edit_bones.new(bname)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        if parent:
            eb.parent = eb_map[parent]
        eb_map[bname] = eb
    bpy.ops.object.mode_set(mode="OBJECT")

    # 2. Sculpt Heroic Armor Mesh with per-bone vertex groups
    bm = bmesh.new()
    v_weights = {}  # vertex -> bone_name

    def tag(verts, bone):
        for v in verts:
            v_weights[v] = bone

    # --- HIPS & BELT ---
    tag(add_part_cyl(bm, (0, 0, 1.08), 0.25, 0.23, 0.28, 10, 0), "Hips")
    tag(add_part_cyl(bm, (0, 0, 1.18), 0.27, 0.27, 0.10, 10, 3), "Hips")  # Heavy RPG belt
    tag(add_part_box(bm, (0, 0.25, 1.18), (0.16, 0.08, 0.14), 2), "Hips")  # Gold belt buckle
    if role == "Mage":
        # Long flowing mage robe skirt!
        tag(add_part_cyl(bm, (0, 0, 0.58), 0.34, 0.24, 1.02, 12, 1), "Hips")
        tag(add_part_box(bm, (0, 0.24, 0.62), (0.20, 0.08, 0.92), 2), "Hips")
    else:
        # Front & back tabard flaps
        tag(add_part_box(bm, (0, 0.22, 0.80), (0.28, 0.06, 0.58), 1), "Hips")
        tag(add_part_box(bm, (0, -0.22, 0.80), (0.28, 0.06, 0.58), 1), "Hips")

    # --- TORSO & BROAD HEROIC CHEST ---
    tag(add_part_cyl(bm, (0, 0, 1.38), 0.24, 0.30, 0.34, 10, 0), "Spine")
    tag(add_part_cyl(bm, (0, 0, 1.66), 0.30, 0.34, 0.36, 12, 0), "Chest")
    tag(add_part_box(bm, (0, 0.24, 1.56), (0.34, 0.14, 0.44), 1), "Chest")  # Tabard chest emblem
    tag(add_part_box(bm, (0, 0.31, 1.62), (0.16, 0.06, 0.18), 2), "Chest")  # Gold chest crest
    tag(add_part_cyl(bm, (0, 0, 1.84), 0.15, 0.13, 0.12, 10, 2), "Chest")   # Gorget collar

    # --- ICONIC OVERSIZED WOW PAULDRONS (SHOULDER ARMOR!) ---
    for sx, bname in ((-1, "UpperArmL"), (1, "UpperArmR")):
        p_r = (0.24, 0.26, 0.22) if role in ("Knight", "Merchant") else (0.20, 0.22, 0.18)
        tag(add_part_sphere(bm, (sx * 0.42, 0.0, 1.78), p_r, 0, subdiv=2), bname)
        # Gold pauldron rim band
        tag(add_part_cyl(bm, (sx * 0.44, 0.0, 1.72), p_r[0] * 1.04, p_r[0] * 0.92, 0.08, 10, 2, rot=(0, sx * 0.35, 0)), bname)
        # Muscular upper arm + forearm bracer + armored gauntlet
        tag(add_part_cyl(bm, (sx * 0.41, 0.0, 1.54), 0.11, 0.13, 0.34, 8, 3), bname)
        low_b = "LowerArmL" if sx < 0 else "LowerArmR"
        tag(add_part_cyl(bm, (sx * 0.45, 0.03, 1.22), 0.10, 0.12, 0.34, 8, 0), low_b)
        tag(add_part_sphere(bm, (sx * 0.46, 0.06, 1.00), (0.09, 0.10, 0.10), 2, subdiv=1), low_b)

    # --- FLOWING HEROIC CAPE ---
    tag(add_part_box(bm, (0, -0.28, 1.18), (0.58, 0.06, 1.18), 1, rot=(0.10, 0, 0)), "Cape")
    tag(add_part_box(bm, (0, -0.34, 0.62), (0.64, 0.06, 0.12), 2, rot=(0.10, 0, 0)), "Cape")

    # --- HEROIC PROPORTIONED HEAD & CLASS HELM/HOOD (1/7.5 OF BODY HEIGHT!) ---
    tag(add_part_sphere(bm, (0, 0.02, 2.04), (0.145, 0.155, 0.175), 4, subdiv=2), "Head")
    if role == "Knight":
        # Stormwind Greathelm + Gold Crest Plume!
        tag(add_part_cyl(bm, (0, 0.0, 2.08), 0.175, 0.165, 0.28, 10, 0), "Head")
        tag(add_part_box(bm, (0, 0.14, 2.04), (0.20, 0.06, 0.08), 2), "Head")  # Visor trim
        tag(add_part_box(bm, (0, -0.02, 2.26), (0.06, 0.26, 0.16), 1), "Head") # Royal blue helm plume!
    elif role == "Mage":
        # Pointed Kirin Tor Wizard Hat with Gold Band!
        tag(add_part_cyl(bm, (0, 0.0, 2.16), 0.34, 0.32, 0.05, 12, 0), "Head")
        tag(add_part_cyl(bm, (0, -0.02, 2.21), 0.19, 0.17, 0.07, 10, 2), "Head")
        tag(add_part_cyl(bm, (0, -0.05, 2.44), 0.18, 0.02, 0.44, 10, 0, rot=(-0.22, 0, 0)), "Head")
    elif role == "Ranger":
        # Deep Ranger Hood
        tag(add_part_sphere(bm, (0, -0.02, 2.08), (0.18, 0.20, 0.20), 1, subdiv=2), "Head")
        tag(add_part_cyl(bm, (0, -0.14, 2.12), 0.12, 0.03, 0.26, 8, 1, rot=(-0.65, 0, 0)), "Head")
    else:
        # Dwarven Horned Steel Cap + Thick Braided Beard!
        tag(add_part_cyl(bm, (0, 0.0, 2.14), 0.18, 0.14, 0.18, 10, 0), "Head")
        tag(add_part_box(bm, (0, 0.14, 1.88), (0.22, 0.12, 0.26), 3), "Head")  # Beard!

    # --- TALL HEROIC LEGS, KNEE GUARDS & ARMORED BOOTS ---
    for sx, u_b, l_b in ((-1, "UpperLegL", "LowerLegL"), (1, "UpperLegR", "LowerLegR")):
        tag(add_part_cyl(bm, (sx * 0.15, 0.0, 0.80), 0.11, 0.13, 0.50, 8, 3), u_b)
        tag(add_part_sphere(bm, (sx * 0.15, 0.09, 0.56), (0.09, 0.08, 0.10), 2, subdiv=1), l_b)  # Knee guard
        tag(add_part_cyl(bm, (sx * 0.15, 0.0, 0.30), 0.11, 0.12, 0.48, 8, 0), l_b)  # Armored greave
        tag(add_part_box(bm, (sx * 0.15, 0.07, 0.07), (0.16, 0.28, 0.14), 3), l_b)  # Heavy boot

    # --- CLASS WEAPONS & OFFHANDS (ATTACHED TO LOWER ARMS!) ---
    if role == "Knight":
        # Glowing Runed Stormwind Greatsword (Right Hand) + Lion Kite Shield (Left Hand)
        tag(add_part_cyl(bm, (0.46, 0.14, 1.00), 0.03, 0.03, 0.32, 6, 3, rot=(math.pi * 0.42, 0, 0)), "LowerArmR")
        tag(add_part_box(bm, (0.46, 0.28, 1.04), (0.28, 0.06, 0.06), 2, rot=(math.pi * 0.42, 0, 0)), "LowerArmR")
        tag(add_part_box(bm, (0.46, 0.84, 1.18), (0.10, 1.12, 0.03), 5, rot=(0.24, 0, 0)), "LowerArmR")
        # Kite Shield on Left Forearm
        tag(add_part_box(bm, (-0.56, 0.12, 1.14), (0.08, 0.54, 0.78), 1), "LowerArmL")
        tag(add_part_box(bm, (-0.59, 0.12, 1.14), (0.04, 0.30, 0.36), 2), "LowerArmL")
    elif role == "Mage":
        # Tall Arcane Staff with Glowing Floating Crystal (Right Hand)
        tag(add_part_cyl(bm, (0.48, 0.18, 1.25), 0.035, 0.042, 2.05, 8, 3, rot=(0.14, 0, 0)), "LowerArmR")
        tag(add_part_sphere(bm, (0.48, 0.34, 2.30), (0.13, 0.13, 0.18), 5, subdiv=1), "LowerArmR")
        tag(add_part_cyl(bm, (0.48, 0.32, 2.15), 0.14, 0.08, 0.12, 8, 2), "LowerArmR")
    elif role == "Ranger":
        # Twin Curved Blades (Left & Right) + Quiver on Back
        tag(add_part_box(bm, (0.46, 0.48, 1.02), (0.05, 0.68, 0.03), 0, rot=(0.18, 0, 0)), "LowerArmR")
        tag(add_part_box(bm, (-0.46, 0.48, 1.02), (0.05, 0.68, 0.03), 0, rot=(0.18, 0, 0)), "LowerArmL")
        tag(add_part_cyl(bm, (0.18, -0.26, 1.56), 0.09, 0.08, 0.64, 8, 3, rot=(0.2, 0.35, 0)), "Chest")
    else:
        # Giant Dwarven Forged Warhammer (Right Hand)
        tag(add_part_cyl(bm, (0.46, 0.28, 1.06), 0.04, 0.04, 1.18, 8, 3, rot=(math.pi * 0.40, 0, 0)), "LowerArmR")
        tag(add_part_box(bm, (0.46, 0.82, 1.24), (0.34, 0.26, 0.34), 0, rot=(0.25, 0, 0)), "LowerArmR")
        tag(add_part_box(bm, (0.46, 0.82, 1.24), (0.37, 0.10, 0.24), 5, rot=(0.25, 0, 0)), "LowerArmR")

    mesh_data = bpy.data.meshes.new(f"{role}Mesh")
    # Capture valid vertex index -> bone name before freeing bmesh
    bm.verts.index_update()
    bm.verts.ensure_lookup_table()
    idx_to_bone = {v.index: b for v, b in v_weights.items() if v.is_valid}
    bm.to_mesh(mesh_data)
    bm.free()

    hero_obj = bpy.data.objects.new(role, mesh_data)
    for m in mats:
        hero_obj.data.materials.append(m)
    bpy.context.collection.objects.link(hero_obj)

    # Assign vertex groups & Armature modifier
    for bname, _, _, _ in bones_spec:
        hero_obj.vertex_groups.new(name=bname)
    for vi, bname in idx_to_bone.items():
        hero_obj.vertex_groups[bname].add([vi], 1.0, "REPLACE")

    hero_obj.parent = arm_obj
    mod = hero_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj

    # 3. Create 7 Smooth Looping NLA Animations matching index.html AnimationMixer clips!
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    def make_action(name, frames, pose_fn):
        act = bpy.data.actions.new(name)
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        for f in frames:
            t = (f - frames[0]) / max(1, frames[-1] - frames[0])
            for pb in arm_obj.pose.bones:
                pb.rotation_euler = (0, 0, 0)
                pb.location = (0, 0, 0)
            pose_fn(t, arm_obj.pose.bones)
            for pb in arm_obj.pose.bones:
                pb.keyframe_insert(data_path="rotation_euler", frame=f)
                if pb.name == "Hips":
                    pb.keyframe_insert(data_path="location", frame=f)
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, int(frames[0]), act)

    # Idle_A: Gentle heroic breathing & subtle weight shift
    make_action("Idle_A", [1, 16, 31], lambda t, b: (
        setattr(b["Chest"], "rotation_euler", (0.04 * math.sin(t * math.tau), 0, 0)),
        setattr(b["UpperArmR"], "rotation_euler", (0.08 + 0.05 * math.sin(t * math.tau), 0, -0.06)),
        setattr(b["UpperArmL"], "rotation_euler", (0.06 - 0.04 * math.sin(t * math.tau), 0, 0.06)),
        setattr(b["Cape"], "rotation_euler", (0.05 * math.sin(t * math.tau), 0, 0)),
    ))

    # Walking_A: Natural RPG stride
    def walk_pose(t, b):
        s = math.sin(t * math.tau)
        b["Hips"].location = (0, 0, abs(s) * 0.04)
        b["UpperLegL"].rotation_euler = (s * 0.52, 0, 0)
        b["UpperLegR"].rotation_euler = (-s * 0.52, 0, 0)
        b["LowerLegL"].rotation_euler = (max(0, -s) * 0.35, 0, 0)
        b["LowerLegR"].rotation_euler = (max(0, s) * 0.35, 0, 0)
        b["UpperArmL"].rotation_euler = (-s * 0.42, 0, 0.05)
        b["UpperArmR"].rotation_euler = (s * 0.42, 0, -0.05)
        b["Chest"].rotation_euler = (0.06, 0, s * 0.08)
        b["Cape"].rotation_euler = (0.14 + abs(s) * 0.08, 0, 0)
    make_action("Walking_A", [1, 8, 15, 22, 29], walk_pose)

    # Running_A: Energetic WoW sprint with forward lean & flowing cape!
    def run_pose(t, b):
        s = math.sin(t * math.tau)
        b["Hips"].location = (0, 0, abs(s) * 0.09)
        b["Chest"].rotation_euler = (0.18, 0, s * 0.14)
        b["UpperLegL"].rotation_euler = (s * 0.88, 0, 0)
        b["UpperLegR"].rotation_euler = (-s * 0.88, 0, 0)
        b["LowerLegL"].rotation_euler = (max(0, -s) * 0.65, 0, 0)
        b["LowerLegR"].rotation_euler = (max(0, s) * 0.65, 0, 0)
        b["UpperArmL"].rotation_euler = (-s * 0.78, 0, 0.08)
        b["UpperArmR"].rotation_euler = (s * 0.78, 0, -0.08)
        b["LowerArmL"].rotation_euler = (-0.55, 0, 0)
        b["LowerArmR"].rotation_euler = (-0.55, 0, 0)
        b["Cape"].rotation_euler = (0.38 + 0.12 * math.sin(t * math.tau * 2), 0, 0)
    make_action("Running_A", [1, 6, 11, 16, 21], run_pose)

    # Melee_1H_Attack_Chop: Heavy overhead WoW melee swing!
    def attack_pose(t, b):
        if t < 0.35:
            u = t / 0.35
            b["UpperArmR"].rotation_euler = (-2.1 * u, 0, -0.25 * u)
            b["Chest"].rotation_euler = (-0.18 * u, 0, -0.25 * u)
        elif t < 0.65:
            u = (t - 0.35) / 0.30
            b["UpperArmR"].rotation_euler = (-2.1 + 2.9 * u, 0, -0.25 + 0.35 * u)
            b["Chest"].rotation_euler = (-0.18 + 0.42 * u, 0, -0.25 + 0.55 * u)
        else:
            u = (t - 0.65) / 0.35
            b["UpperArmR"].rotation_euler = (0.8 * (1 - u), 0, 0.1 * (1 - u))
            b["Chest"].rotation_euler = (0.24 * (1 - u), 0, 0.30 * (1 - u))
        b["UpperArmL"].rotation_euler = (-0.45, 0, 0.25)
    make_action("Melee_1H_Attack_Chop", [1, 6, 11, 16, 21], attack_pose)

    # Spellcast_Shoot: Iconic two-hand arcane cast!
    def cast_pose(t, b):
        s = math.sin(t * math.pi)
        b["UpperArmL"].rotation_euler = (-1.35 * s, 0, 0.28 * s)
        b["UpperArmR"].rotation_euler = (-1.45 * s, 0, -0.28 * s)
        b["Chest"].rotation_euler = (-0.12 * s, 0, 0)
        b["Cape"].rotation_euler = (0.22 * s, 0, 0)
    make_action("Spellcast_Shoot", [1, 8, 15, 22], cast_pose)

    # Cheer: Victory arms raised!
    def cheer_pose(t, b):
        s = 0.5 + 0.5 * math.sin(t * math.tau)
        b["UpperArmL"].rotation_euler = (-2.4 - 0.3 * s, 0, 0.25)
        b["UpperArmR"].rotation_euler = (-2.4 - 0.3 * s, 0, -0.25)
        b["Hips"].location = (0, 0, s * 0.12)
    make_action("Cheer", [1, 10, 19], cheer_pose)

    # Sit_Floor_Idle: Resting by campfire or inn!
    def sit_pose(t, b):
        b["Hips"].location = (0, 0, -0.58)
        b["UpperLegL"].rotation_euler = (-1.35, 0, 0.22)
        b["UpperLegR"].rotation_euler = (-1.35, 0, -0.22)
        b["LowerLegL"].rotation_euler = (0.55, 0, 0)
        b["LowerLegR"].rotation_euler = (0.55, 0, 0)
        b["Chest"].rotation_euler = (0.12 + 0.04 * math.sin(t * math.tau), 0, 0)
    make_action("Sit_Floor_Idle", [1, 16, 31], sit_pose)

    arm_obj.animation_data.action = None
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_animations=True,
        export_nla_strips=True,
        export_materials="EXPORT",
    )


def main():
    specs = [
        ("Knight.glb", "Knight"),
        ("Mage.glb", "Mage"),
        ("Rogue_Hooded.glb", "Ranger"),
        ("Barbarian.glb", "Merchant"),
    ]
    for fname, role in specs:
        out_p = os.path.join(CHAR_DIR, fname)
        print(f"Building heroic WoW character {fname} ({role})...", flush=True)
        build_hero(out_p, role)
    print("DONE! All 4 heroic WoW RPG character rigs exported.", flush=True)


if __name__ == "__main__":
    main()
