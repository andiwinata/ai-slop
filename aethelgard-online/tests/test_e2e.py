#!/usr/bin/env python3
"""Automated Playwright E2E regression tests for WoW: Forever (Eastern Kingdoms 3D)."""
import functools
import http.server
import math
import os
import socketserver
import sys
import tempfile
import threading
import time

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DEFAULT_SHOT_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/9608f973-99ad-4092-8b6c-bce10dba5f88/scratch"
SHOT_DIR = os.environ.get("TEST_SHOT_DIR", DEFAULT_SHOT_DIR if os.path.isdir(os.path.dirname(DEFAULT_SHOT_DIR)) else tempfile.gettempdir())
os.makedirs(SHOT_DIR, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=ROOT)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def png_mean_luma(img_path, fx=0.25, fy=0.25, fw=0.50, fh=0.50):
    img = Image.open(img_path).convert("RGB")
    w, h = img.size
    box = (int(w * fx), int(h * fy), int(w * (fx + fw)), int(h * (fy + fh)))
    crop = img.crop(box)
    pixels = list(crop.get_flattened_data())
    if not pixels:
        return 0.0
    total = sum(0.2126 * r + 0.7152 * g + 0.0722 * b for r, g, b in pixels)
    return total / len(pixels)


def wait_frames(page, count=3):
    page.evaluate(
        """(n) => new Promise((res) => {
            let k = 0;
            const step = () => { if (++k >= n) res(); else requestAnimationFrame(step); };
            requestAnimationFrame(step);
        })""",
        count,
    )


def main():
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/index.html"
    failures = []

    def check(cond, msg):
        if cond:
            print(f"PASS: {msg}", flush=True)
        else:
            print(f"FAIL: {msg}", file=sys.stderr, flush=True)
            failures.append(msg)

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path="/usr/bin/google-chrome",
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                    "--no-sandbox",
                ],
            )

            # --- 1. DESKTOP 1280x720 ---
            print("Launching desktop 1280x720...", flush=True)
            ctx = browser.new_context(viewport={"width": 1280, "height": 720})
            page = ctx.new_page()
            console_errs, page_errs = [], []
            page.on("console", lambda m: console_errs.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errs.append(str(e)))

            page.goto(base_url, wait_until="domcontentloaded", timeout=45000)
            page.wait_for_selector("#loader.hide", timeout=60000)
            wait_frames(page, 3)

            s0 = page.evaluate("() => window.__WOW_DEBUG__.getStats()")
            check(s0["players"] >= 380, f"players >= 380 ({s0['players']})")
            check(s0["npcs"] >= 120, f"npcs >= 120 ({s0['npcs']})")
            check(s0["insideBuildings"] == 0, f"insideBuildings == 0 at boot ({s0['insideBuildings']})")
            check(s0["inWater"] == 0, f"inWater == 0 at boot ({s0['inWater']})")
            check(s0["floatingChars"] == 0, f"floatingChars == 0 at boot ({s0['floatingChars']})")
            check(s0["mountedWithoutHorse"] == 0, f"mountedWithoutHorse == 0 at boot ({s0['mountedWithoutHorse']})")

            # Wait 3.0s of live simulation & re-assert invariants stay 0
            time.sleep(3.0)
            wait_frames(page, 3)
            s1 = page.evaluate("() => window.__WOW_DEBUG__.getStats()")
            check(s1["insideBuildings"] == 0, f"insideBuildings == 0 after 3s ({s1['insideBuildings']})")
            check(s1["inWater"] == 0, f"inWater == 0 after 3s ({s1['inWater']})")
            check(s1["floatingChars"] == 0, f"floatingChars == 0 after 3s ({s1['floatingChars']})")
            check(s1["mountedWithoutHorse"] == 0, f"mountedWithoutHorse == 0 after 3s ({s1['mountedWithoutHorse']})")

            # Shot 1: Octagonal Stormwind aerial view
            page.evaluate("() => window.__WOW_DEBUG__.setCam(-107, 155, 198, -107, 3, 47)")
            wait_frames(page, 2)
            page.screenshot(path=os.path.join(SHOT_DIR, "test_sw_aerial.png"), timeout=120000, animations="disabled")
            print("Saved test_sw_aerial.png", flush=True)

            # Shot 2: Rapid-Tide water reflection view (clear of west trees overlooking Harbor & Galleon)
            page.evaluate("() => window.__WOW_DEBUG__.setCam(-218, 16, 56, -264, 0.0, 42)")
            wait_frames(page, 2)
            page.screenshot(path=os.path.join(SHOT_DIR, "test_water.png"), timeout=120000, animations="disabled")
            print("Saved test_water.png", flush=True)

            # Shot 3 & 4: Night mode zoomed-out vs zoomed-in luminance check via PIL
            night_far_path = os.path.join(SHOT_DIR, "test_night_far.png")
            page.evaluate("() => { window.__WOW_DEBUG__.setTimeMode('night'); window.__WOW_DEBUG__.setCam(-52, 84, 178, -104, 3, 62); }")
            wait_frames(page, 2)
            page.screenshot(path=night_far_path, timeout=120000, animations="disabled")
            luma_far = png_mean_luma(night_far_path, 0.25, 0.25, 0.50, 0.50)
            print(f"Saved test_night_far.png (luma={luma_far:.1f})", flush=True)

            night_near_path = os.path.join(SHOT_DIR, "test_night_near.png")
            page.evaluate("() => window.__WOW_DEBUG__.setCam(-96, 12, 114, -96, 3, 86)")
            wait_frames(page, 2)
            page.screenshot(path=night_near_path, timeout=120000, animations="disabled")
            luma_near = png_mean_luma(night_near_path, 0.25, 0.25, 0.50, 0.50)
            print(f"Saved test_night_near.png (luma={luma_near:.1f})", flush=True)

            ratio = luma_near / max(luma_far, 1.0)
            check(luma_far >= 24.0, f"Night aerial luminance readable (far={luma_far:.1f}, near={luma_near:.1f}, ratio={ratio:.2f})")
            check(0.45 <= ratio <= 2.4, f"Night close/far luminance balanced (ratio={ratio:.2f})")

            # Shot 5: Third-person view reused on same page (stays 'third', never collapses to 'fpv')
            page.evaluate("() => { window.__WOW_DEBUG__.setTimeMode('day'); window.__WOW_DEBUG__.enterThirdPersonByIdx(0); }")
            time.sleep(2.0)
            wait_frames(page, 2)
            s_tp = page.evaluate("() => window.__WOW_DEBUG__.getStats()")
            check(s_tp["camMode"] == "third", f"3rd-person stays 'third' after 2s ({s_tp['camMode']})")
            check(s_tp["badHorses"] == 0 and s_tp["horsePoolAnimated"], f"MOUNT_POOL horses are animated grounded meshes (visible={s_tp['visibleHorses']}, bad={s_tp['badHorses']}, animated={s_tp['horsePoolAnimated']})")
            check(s_tp["winterVeilOn"] and s_tp["weatherHasSpriteMap"], f"Winter Veil ON & weather uses sprite textures (xmas={s_tp['winterVeilOn']}, weatherMap={s_tp['weatherHasSpriteMap']})")
            check(s_tp["drawCalls"] <= 1400 and s_tp["triangles"] <= 1600000, f"Balanced perf budget (drawCalls={s_tp['drawCalls']}<=1400, tris={s_tp['triangles']}<=1.6M)")
            check(not s0["exploreMode"], f"Desktop Explore Mode OFF by default ({s0['exploreMode']})")
            page.screenshot(path=os.path.join(SHOT_DIR, "test_third_person.png"), timeout=120000, animations="disabled")
            print(f"Saved test_third_person.png (visibleHorses={s_tp['visibleHorses']})", flush=True)

            # Shot 6: Ironforge Great Forge + Molten Lava Ring + Dense Wards + Snow Sprites!
            page.evaluate("() => { window.__WOW_DEBUG__.setWeatherMode('snow'); window.__WOW_DEBUG__.setCam(18, 42, -192, -28, 6.2, -240); }")
            wait_frames(page, 2)
            page.screenshot(path=os.path.join(SHOT_DIR, "test_ironforge.png"), timeout=120000, animations="disabled")
            print("Saved test_ironforge.png", flush=True)

            # Shot 7: Enterable 3D House Interior (Profession Training + Loot Selling + Exit)
            int_res = page.evaluate("""() => {
              const g0 = window.__WOW_DEBUG__.getStats().gold;
              window.__WOW_DEBUG__.enterBuilding('tavern');
              const sIn = window.__WOW_DEBUG__.getStats();
              const trained = window.__WOW_DEBUG__.trainProfession('blacksmithing');
              const sold = window.__WOW_DEBUG__.sellAllLoot();
              const g1 = window.__WOW_DEBUG__.getStats().gold;
              return { inInterior: sIn.inInterior, name: sIn.interiorName, trained, sold, g0, g1 };
            }""")
            wait_frames(page, 2)
            page.screenshot(path=os.path.join(SHOT_DIR, "test_interior.png"), timeout=120000, animations="disabled")
            exited = page.evaluate("() => { window.__WOW_DEBUG__.exitBuilding(); return !window.__WOW_DEBUG__.getStats().inInterior; }")
            check(int_res["inInterior"] and int_res["trained"] and int_res["sold"] > 0 and exited,
                  f"Enterable 3D house works (name={int_res['name']}, trained={int_res['trained']}, sold=+{int_res['sold']}g, exited={exited})")
            print("Saved test_interior.png", flush=True)

            # Shot 8: Redridge Mountains (Lakeshire + Lake Everstill) & Shot 9: Duskwood (Darkshire)
            page.evaluate("() => { window.__WOW_DEBUG__.setWeatherMode('clear'); window.__WOW_DEBUG__.setCam(314, 34, 198, 364, 2.5, 146); }")
            wait_frames(page, 2)
            page.screenshot(path=os.path.join(SHOT_DIR, "test_redridge.png"), timeout=120000, animations="disabled")
            print("Saved test_redridge.png", flush=True)

            page.evaluate("() => { window.__WOW_DEBUG__.setWeatherMode('rain'); window.__WOW_DEBUG__.setCam(72, 28, 392, 112, 2.5, 356); }")
            wait_frames(page, 2)
            page.screenshot(path=os.path.join(SHOT_DIR, "test_duskwood.png"), timeout=120000, animations="disabled")
            print("Saved test_duskwood.png", flush=True)

            check(len(console_errs) == 0, f"Desktop console errors == 0 ({console_errs[:3]})")
            check(len(page_errs) == 0, f"Desktop page errors == 0 ({page_errs[:3]})")
            ctx.close()

            # --- 2. MOBILE 390x740 ---
            print("Launching mobile 390x740...", flush=True)
            mctx = browser.new_context(viewport={"width": 390, "height": 740}, has_touch=True, is_mobile=True)
            mpage = mctx.new_page()
            m_cerr, m_perr = [], []
            mpage.on("console", lambda m: m_cerr.append(m.text) if m.type == "error" else None)
            mpage.on("pageerror", lambda e: m_perr.append(str(e)))

            mpage.goto(base_url, wait_until="domcontentloaded", timeout=45000)
            mpage.wait_for_selector("#loader.hide", timeout=60000)
            wait_frames(mpage, 2)

            top_scroll = mpage.evaluate("() => { const el = document.querySelector('.top-row'); return { ov: getComputedStyle(el).overflowX, sw: el.scrollWidth, cw: el.clientWidth }; }")
            check(top_scroll["ov"] == "auto", f"Mobile .top-row is horizontally scrollable ({top_scroll})")

            # Mobile & tablet should have Walk Explore Mode ON by default!
            ms0 = mpage.evaluate("() => window.__WOW_DEBUG__.getStats()")
            joy_vis = mpage.is_visible("#exploreControls")
            check(joy_vis and ms0["exploreMode"] and ms0["exploreStyle"] == "walk", f"Mobile Walk joystick ON by default ({ms0['exploreMode']}, {ms0['exploreStyle']}, vis={joy_vis})")

            # Real drag on #joyBase forward (-Y)
            p_before = ms0["camPos"]
            box = mpage.locator("#joyBase").bounding_box()
            cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
            mpage.mouse.move(cx, cy)
            mpage.mouse.down()
            mpage.mouse.move(cx, cy - 36, steps=4)
            wait_frames(mpage, 5)
            time.sleep(0.3)
            wait_frames(mpage, 4)
            mpage.mouse.up()
            ms1 = mpage.evaluate("() => window.__WOW_DEBUG__.getStats()")
            p_after = ms1["camPos"]
            moved = math.hypot(p_after[0] - p_before[0], p_after[2] - p_before[2])
            check(moved > 2.0, f"Joystick drag moves camera horizontally > 2.0m ({moved:.2f}m)")

            # Toggle Walk -> Free-Fly and test #altUpBtn
            mpage.click("#exploreStyleBtn")
            wait_frames(mpage, 2)
            ms2 = mpage.evaluate("() => window.__WOW_DEBUG__.getStats()")
            alt_vis = mpage.is_visible("#altUpBtn")
            check(ms2["exploreStyle"] == "fly" and alt_vis, f"#exploreStyleBtn switches to Free-Fly & shows ▲/▼ ({ms2['exploreStyle']}, vis={alt_vis})")

            y_before = ms2["camPos"][1]
            abox = mpage.locator("#altUpBtn").bounding_box()
            mpage.mouse.move(abox["x"] + abox["width"] / 2, abox["y"] + abox["height"] / 2)
            mpage.mouse.down()
            wait_frames(mpage, 5)
            time.sleep(0.3)
            wait_frames(mpage, 4)
            mpage.mouse.up()
            ms3 = mpage.evaluate("() => window.__WOW_DEBUG__.getStats()")
            check(ms3["camPos"][1] > y_before + 1.0, f"▲ button increases Free-Fly altitude ({y_before:.2f} -> {ms3['camPos'][1]:.2f})")

            mpage.screenshot(path=os.path.join(SHOT_DIR, "test_mobile_joy.png"), timeout=120000, animations="disabled")
            print("Saved test_mobile_joy.png", flush=True)

            # Toggle Explore Mode off
            mpage.click("#exploreBtn")
            wait_frames(mpage, 2)
            ms4 = mpage.evaluate("() => window.__WOW_DEBUG__.getStats()")
            check(not ms4["exploreMode"] and not mpage.is_visible("#exploreControls"), f"Mobile #exploreBtn toggles Explore Mode off ({ms4['exploreMode']})")

            check(len(m_cerr) == 0, f"Mobile console errors == 0 ({m_cerr[:3]})")
            check(len(m_perr) == 0, f"Mobile page errors == 0 ({m_perr[:3]})")
            mctx.close()
            browser.close()
    finally:
        httpd.shutdown()

    print(f"\nScreenshots saved in: {SHOT_DIR}", flush=True)
    if failures:
        print(f"E2E FAILED: {len(failures)} assertion(s) failed.", file=sys.stderr, flush=True)
        sys.exit(1)
    print("ALL PLAYWRIGHT E2E TESTS PASSED!", flush=True)


if __name__ == "__main__":
    main()
