import http.server
import socketserver
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
DIST_DIR = ROOT / "dist"
OUT_DIR = ROOT / "scripts" / "video" / "assets_captured"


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


def main():
    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/"
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1920, "height": 1080})
        page.goto(url, wait_until="networkidle")
        page.wait_for_timeout(600)
        page.locator("button:has-text('开启新的高中三年')").first.click()
        page.wait_for_timeout(500)
        page.locator("button:has-text('确认'), button:has-text('入学'), button:has-text('开学'), button[type='submit']").first.click()
        page.wait_for_timeout(900)

        # Go back to title screen cleanly first so campus loop cannot overwrite localStorage!
        page.goto(url, wait_until="networkidle")
        page.wait_for_timeout(500)

        # Now on title screen, mutate auto save to month = 1 (January -> 寒冬搜打撤合宿)
        res = page.evaluate("""() => {
            const k = 'baseball_academy_save_v1_auto';
            const raw = localStorage.getItem(k);
            if (!raw) return 'NO_AUTO_SAVE';
            const parsed = JSON.parse(raw);
            parsed.state.month = 1;
            parsed.state.totalMonthsElapsed = 4;
            parsed.state.completedCampKeys = [];
            parsed.state.activeCampRun = null;
            // Mark opening story as seen so it doesn't pop up
            if (parsed.state.storyState) {
                parsed.state.storyState.completedNodeIds = parsed.state.storyState.completedNodeIds || [];
                if (!parsed.state.storyState.completedNodeIds.includes('y1_opening')) {
                    parsed.state.storyState.completedNodeIds.push('y1_opening');
                }
            }
            localStorage.setItem(k, JSON.stringify(parsed));
            return 'SET_MONTH_1_OK';
        }""")
        print("[camp] Title-screen mutate:", res)

        # Reload title screen so SaveSlotMeta picks up month=1
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(600)
        page.locator("button:has-text('继续游玩')").first.click()
        page.wait_for_timeout(500)
        page.locator("button:has-text('读取')").first.click()
        page.wait_for_timeout(900)

        # Dismiss any event/story modal if present
        for _ in range(6):
            sk = page.locator("button:has-text('跳过'), button:has-text('继续'), button:has-text('确定'), button:has-text('知道了')").first
            if sk.is_visible():
                try:
                    sk.click(timeout=800)
                    page.wait_for_timeout(250)
                except Exception:
                    break
            else:
                break

        date_text = page.locator(".hud-date-pill").first.inner_text() if page.locator(".hud-date-pill").first.is_visible() else "N/A"
        print("[camp] Loaded date pill:", date_text)

        camp_btn = page.locator("button:has-text('搜打撤合宿')").first
        if camp_btn.is_visible():
            camp_btn.click()
            page.wait_for_timeout(800)
            page.screenshot(path=str(OUT_DIR / "13_camp_extraction.png"))
            print("[camp] Captured 13_camp_extraction.png!")

            # Click 2-3 adjacent grid cells to reveal loot, safe box & risk zones!
            for click_round in range(3):
                # Click any enabled tile button inside the camp grid (not close/extract buttons)
                clicked = page.evaluate("""() => {
                    const modal = document.querySelector('.modal-backdrop');
                    if (!modal) return false;
                    const btns = Array.from(modal.querySelectorAll('button'));
                    for (const b of btns) {
                        if (b.disabled) continue;
                        const t = (b.innerText || '').trim();
                        if (t.includes('关闭') || t.includes('撤离') || t.includes('放弃') || t.includes('返回')) continue;
                        const rect = b.getBoundingClientRect();
                        if (rect.width >= 55 && rect.height >= 45 && rect.width <= 180) {
                            b.click();
                            return t || 'tile';
                        }
                    }
                    return false;
                }""")
                print(f"[camp] Tile click {click_round+1}:", clicked)
                page.wait_for_timeout(500)
            page.screenshot(path=str(OUT_DIR / "13b_camp_grid.png"))
            print("[camp] Captured 13b_camp_grid.png!")
        else:
            print("[camp] ERROR: Camp button still not visible!")
        browser.close()
    httpd.shutdown()


if __name__ == "__main__":
    main()
