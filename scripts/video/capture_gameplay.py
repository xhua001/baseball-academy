import http.server
import os
import socketserver
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
DIST_DIR = ROOT / "dist"
OUT_DIR = ROOT / "scripts" / "video" / "assets_captured"
OUT_DIR.mkdir(parents=True, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST_DIR), **kwargs)

    def log_message(self, format, *args):
        pass


def start_server():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def dismiss_any_modals(page, max_clicks=6):
    """Dismiss story dialogs or event modals if they pop up automatically."""
    for _ in range(max_clicks):
        page.wait_for_timeout(300)
        # Skip story dialog if present
        skip_btn = page.locator("button:has-text('跳过'), button:has-text('继续'), button:has-text('确定'), button:has-text('知道了'), button:has-text('收下')").first
        if skip_btn.is_visible():
            try:
                skip_btn.click(timeout=1000)
                page.wait_for_timeout(250)
                continue
            except Exception:
                pass
        break


def safe_click(locator, timeout=2500):
    try:
        if locator.is_visible(timeout=800):
            locator.click(timeout=timeout)
            return True
    except Exception:
        pass
    return False


def close_modal(page):
    for sel in [
        ".modal-backdrop button:has-text('关闭')",
        ".modal-backdrop button:has-text('✕')",
        ".modal-backdrop button:has-text('×')",
        ".modal-backdrop button:has-text('返回')",
        ".modal-backdrop button[aria-label='关闭']",
    ]:
        if safe_click(page.locator(sel).first, timeout=1500):
            page.wait_for_timeout(350)
            return
    # Fallback: press Escape
    page.keyboard.press("Escape")
    page.wait_for_timeout(350)


def main():
    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/"
    print(f"[capture] Serving dist at {url}")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1920, "height": 1080},
            device_scale_factor=1,
            record_video_dir=str(OUT_DIR / "raw_videos"),
            record_video_size={"width": 1920, "height": 1080},
        )
        page = context.new_page()
        page.goto(url, wait_until="networkidle")
        page.wait_for_timeout(1200)

        # 1. Title screen
        page.screenshot(path=str(OUT_DIR / "01_title.png"))
        print("[capture] 01_title.png")

        # 2. Click start new game -> Create Protagonist
        start_btn = page.locator("button:has-text('开启新的高中三年'), button:has-text('开启新'), button:has-text('开始')").first
        if start_btn.is_visible():
            start_btn.click()
            page.wait_for_timeout(900)
            page.screenshot(path=str(OUT_DIR / "02_create_protagonist.png"))
            print("[capture] 02_create_protagonist.png")

            # Confirm protagonist creation (try primary submit / start button)
            confirm_btn = page.locator("button:has-text('确认'), button:has-text('开学'), button:has-text('入学'), button:has-text('开启'), button:has-text('出发'), button:has-text('创建'), button[type='submit']").first
            if confirm_btn.is_visible():
                confirm_btn.click()
                page.wait_for_timeout(1400)

        # 3. Capture opening story dialog if it appears!
        if page.locator("button:has-text('跳过'), button:has-text('下一句'), .story-dialog").first.is_visible():
            page.wait_for_timeout(500)
            page.screenshot(path=str(OUT_DIR / "10_story_dialog.png"))
            print("[capture] 10_story_dialog.png (opening story)")
            dismiss_any_modals(page, max_clicks=10)

        # 4. Clean 2.5D Campus view (let chibi characters walk for 2.5s)
        page.wait_for_timeout(2000)
        page.screenshot(path=str(OUT_DIR / "03_campus_main.png"))
        print("[capture] 03_campus_main.png")

        # Zoom in slightly for a lush close-up campus shot
        zoom_in = page.locator("button[aria-label='放大视野']").first
        if zoom_in.is_visible():
            zoom_in.click()
            page.wait_for_timeout(400)
            zoom_in.click()
            page.wait_for_timeout(1200)
            page.screenshot(path=str(OUT_DIR / "03b_campus_closeup.png"))
            print("[capture] 03b_campus_closeup.png")
            recenter = page.locator("button[aria-label='居中全景']").first
            if recenter.is_visible():
                recenter.click()
                page.wait_for_timeout(400)

        # 5. Build modal (synergy golden highlight)
        page.locator("button:has-text('🏗️ 建造')").first.click()
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT_DIR / "04_build_synergy.png"))
        print("[capture] 04_build_synergy.png")
        close_modal(page)

        # 6. Blueprint mode
        page.locator("button:has-text('📐 蓝图')").first.click()
        page.wait_for_timeout(600)
        page.screenshot(path=str(OUT_DIR / "04b_blueprint.png"))
        print("[capture] 04b_blueprint.png")
        exit_bp = page.locator("button:has-text('完成 / 退出编辑')").first
        if exit_bp.is_visible():
            exit_bp.click()
            page.wait_for_timeout(400)

        # 7. Management (12 Sponsors + 8 Club Events)
        page.locator("button:has-text('💼 赞助/活动')").first.click()
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT_DIR / "05_management_sponsors.png"))
        print("[capture] 05_management_sponsors.png")
        # Switch to Club Events tab if available (scoped inside modal!)
        if safe_click(page.locator(".modal-backdrop button:has-text('社团活动'), .modal-backdrop button:has-text('校园活动')").first):
            page.wait_for_timeout(500)
            page.screenshot(path=str(OUT_DIR / "05b_management_events.png"))
            print("[capture] 05b_management_events.png")
        close_modal(page)

        # 8. Managers modal
        safe_click(page.locator("button:has-text('💖 经理人')").first)
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT_DIR / "06_manager_modal.png"))
        print("[capture] 06_manager_modal.png")
        close_modal(page)

        # 9. Roster & Diamond Lineup & Progression
        safe_click(page.locator("button:has-text('⚾ 球队/特训')").first)
        page.wait_for_timeout(800)
        page.screenshot(path=str(OUT_DIR / "07_roster_main.png"))
        print("[capture] 07_roster_main.png")

        # Try clicking lineup/diamond tab inside modal
        if safe_click(page.locator(".modal-backdrop button:has-text('守位'), .modal-backdrop button:has-text('阵型'), .modal-backdrop button:has-text('打线'), .modal-backdrop button:has-text('球场')").first):
            page.wait_for_timeout(700)
            page.screenshot(path=str(OUT_DIR / "08_lineup_diamond.png"))
            print("[capture] 08_lineup_diamond.png")

        # Try clicking player detail / training / gear / arsenal inside modal
        for tab_kw, fname in [
            ("装备", "07b_roster_gear.png"),
            ("特技", "07c_roster_traits.png"),
            ("球种", "07d_roster_arsenal.png"),
            ("特训", "07e_roster_train.png"),
            ("料理", "07f_roster_food.png"),
            ("觉醒", "07g_roster_awakening.png"),
        ]:
            if safe_click(page.locator(f".modal-backdrop button:has-text('{tab_kw}')").first, timeout=1500):
                page.wait_for_timeout(500)
                page.screenshot(path=str(OUT_DIR / fname))
                print(f"[capture] {fname}")
        close_modal(page)

        # 10. Schedule modal (64 schools, practice matches)
        safe_click(page.locator("button:has-text('📅 日程')").first)
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT_DIR / "09_schedule_modal.png"))
        print("[capture] 09_schedule_modal.png")
        close_modal(page)

        # 11. Story Log (12 chapters + 4 rivals)
        safe_click(page.locator("button:has-text('📖 故事')").first)
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT_DIR / "11_story_log.png"))
        print("[capture] 11_story_log.png")
        if safe_click(page.locator(".modal-backdrop button:has-text('宿敌'), .modal-backdrop button:has-text('一生之敌')").first):
            page.wait_for_timeout(500)
            page.screenshot(path=str(OUT_DIR / "11b_rivals_log.png"))
            print("[capture] 11b_rivals_log.png")
        close_modal(page)

        # 12. Advance to October (National Day 32-team tournament!)
        if safe_click(page.locator("button:has-text('⏭ 下个月')").first):
            page.wait_for_timeout(800)
            dismiss_any_modals(page, max_clicks=8)

        # Open Match Select in October -> should show Oct National Day 32-team tournament!
        safe_click(page.locator("button:has-text('🏆 比赛')").first)
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT_DIR / "12_match_select_oct.png"))
        print("[capture] 12_match_select_oct.png")

        # Enter the 32-team tournament bracket!
        if safe_click(page.locator(".modal-backdrop button:has-text('报名'), .modal-backdrop button:has-text('出战'), .modal-backdrop button:has-text('开赛'), .modal-backdrop button:has-text('32')").first):
            page.wait_for_timeout(900)
            page.screenshot(path=str(OUT_DIR / "12b_tournament_bracket.png"))
            print("[capture] 12b_tournament_bracket.png")

            # Start Round 1 live match!
            if safe_click(page.locator(".modal-backdrop button:has-text('开始比赛'), .modal-backdrop button:has-text('出战'), .modal-backdrop button:has-text('进入赛场')").first):
                page.wait_for_timeout(1200)
                page.screenshot(path=str(OUT_DIR / "14_live_match_start.png"))
                print("[capture] 14_live_match_start.png")
                # Let match animate for 3.5 seconds and snap action frame
                page.wait_for_timeout(3500)
                page.screenshot(path=str(OUT_DIR / "14b_live_match_action.png"))
                print("[capture] 14b_live_match_action.png")
                # Fast-forward or skip match to return to campus
                safe_click(page.locator("button:has-text('跳过'), button:has-text('直达'), button:has-text('结算'), button:has-text('快进')").first)
                page.wait_for_timeout(1000)
                for _ in range(5):
                    if safe_click(page.locator("button:has-text('返回校园'), button:has-text('确认'), button:has-text('继续'), button:has-text('跳过')").first, timeout=1500):
                        page.wait_for_timeout(600)
                    else:
                        break
        else:
            close_modal(page)

        # Close bracket if open
        close_modal(page)
        dismiss_any_modals(page, max_clicks=6)

        # 13. Advance to January to capture Extraction Training Camp (搜打撤合宿)!
        for step in range(4):
            if safe_click(page.locator("button:has-text('⏭ 下个月')").first):
                page.wait_for_timeout(600)
                safe_click(page.locator(".modal-backdrop button:has-text('仍然进入'), .modal-backdrop button:has-text('直接进入'), .modal-backdrop button:has-text('跳过')").first, timeout=1500)
                page.wait_for_timeout(500)
                dismiss_any_modals(page, max_clicks=6)
            if safe_click(page.locator("button:has-text('搜打撤合宿')").first):
                print(f"[capture] Found Extraction Camp button at step {step}")
                page.wait_for_timeout(800)
                page.screenshot(path=str(OUT_DIR / "13_camp_extraction.png"))
                print("[capture] 13_camp_extraction.png")
                if safe_click(page.locator(".modal-backdrop button:has-text('出发'), .modal-backdrop button:has-text('进入合宿'), .modal-backdrop button:has-text('开始探索')").first):
                    page.wait_for_timeout(700)
                    page.screenshot(path=str(OUT_DIR / "13b_camp_grid.png"))
                    print("[capture] 13b_camp_grid.png")
                break

        page.wait_for_timeout(500)
        context.close()
        browser.close()

    httpd.shutdown()
    print("[capture] Done! Captured assets in:", OUT_DIR)


if __name__ == "__main__":
    main()
