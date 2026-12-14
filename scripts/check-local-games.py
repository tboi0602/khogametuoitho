"""Run with Python Playwright + Microsoft Edge against a running Next dev server."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("GAME_HUB_URL", "http://127.0.0.1:3042").rstrip("/")


def button(name):
    return page.get_by_role("button", name=name, exact=True)


def setup(game):
    page.goto(f"{base}/play/?game={game}&mode=local")


def caro():
    setup("caro")
    button("Bắt đầu trận local").click()
    canvas = page.locator("canvas").first
    canvas.hover()
    page.mouse.wheel(0, 130)
    page.wait_for_timeout(150)
    button("Đặt lại bản đồ").click()
    canvas.scroll_into_view_if_needed()
    rect = canvas.bounding_box()
    x, y = rect["x"] + rect["width"]/2, rect["y"] + rect["height"]/2
    for i in range(5):
        page.mouse.click(x + 38*i, y)
        if i < 4:
            page.mouse.click(x + 38*i, y+38)
    button("Chơi ván mới").click()
    expect(page.get_by_text("Ván 2", exact=False).first).to_be_visible()
    button("Đầu hàng").click()
    button("Xác nhận đầu hàng").click()
    expect(button("Chơi ván mới")).to_be_visible()


def block(sprint):
    setup("block-duel")
    if sprint:
        page.get_by_text("Sprint 40 hàng", exact=True).click()
        # Fix only the random seed at match creation. Play all 104 pieces via keyboard.
        page.evaluate("window.savedRandom=Math.random; Math.random=()=>0.000001")
    button("Vào chơi").click()
    if sprint:
        expect(button("Bắt đầu")).to_be_visible()
        page.evaluate("Math.random=window.savedRandom")
    button("Bắt đầu").click()
    button("Cài đặt").click()
    button("Cài đặt").click()
    page.keyboard.press("Escape")
    expect(page.get_by_role("heading", name="Tạm dừng")).to_be_visible()
    page.keyboard.press("Enter")
    expect(button("Tạm dừng")).to_be_visible()
    for _ in range(18):
        page.keyboard.press("Space")
    expect(page.get_by_role("heading", name="Hết chỗ rồi!")).to_be_visible()
    page.get_by_role("status").get_by_role("button", name="Chơi lại").click()
    expect(button("Bắt đầu")).to_be_visible()
    if sprint:
        button("Bắt đầu").click()
        codes = dict(U="ArrowUp",L="ArrowLeft",R="ArrowRight",D="Space")
        for piece in Path(__file__).with_name("sprint-replay.txt").read_text().split():
            for key in piece:
                page.keyboard.press(codes[key])
        expect(page.get_by_role("heading",name="Đủ 40 hàng!")).to_be_visible()
        assert page.evaluate("Number(localStorage.getItem('kgt-block-duel-sprint-best'))>0")


def chaos():
    setup("chaos-world")
    button("Vào chơi").click()
    canvas = page.locator("canvas").first
    canvas.hover()
    button("Điều khiển").click()
    if not page.evaluate("!!window.__OHMYGAME_PLAYTEST__"):
        expect(button("Tiếp tục")).to_be_visible()
        button("Tiếp tục").click()
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        expect(page.get_by_text("Đã tạm dừng", exact=True)).to_be_visible()
        button("Tiếp tục").click()
        expect(button("Điều khiển")).to_be_visible()
        return
    clock = "window.__OHMYGAME_PLAYTEST__.snapshot().time"
    before = page.evaluate(clock)
    page.wait_for_timeout(1100)
    assert page.evaluate(clock) == before
    button("Tiếp tục").click()
    page.wait_for_function(clock + " < " + str(before))
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    button("Tiếp tục").click()
    initial = page.evaluate("window.__OHMYGAME_PLAYTEST__.snapshot().matchId")
    page.evaluate("""() => {
      const game = window.__OHMYGAME_PLAYTEST__;
      for(let i=0; i<100 && !(game.snapshot().ended && game.snapshot().rematchIn===0); i++) game.step(2000);
    }""")
    page.wait_for_function("id => window.__OHMYGAME_PLAYTEST__.snapshot().matchId !== id", arg=initial)


def tank(count):
    setup("tank-maze")
    button(f"{count} người chơi").click()
    button("Bắt đầu trận local").click()
    for seat in range(count):
        page.get_by_role("option").nth(seat).click()
        button("Xác nhận và chuyển lượt").click()
    button("Sẵn sàng, vào trận").click()
    canvas = page.get_by_label("Khu vực chơi Tank Maze")
    canvas.hover()
    for key in ["w", "ArrowUp", "Space", "Enter"]:
        page.keyboard.down(key)
    if count == 3:
        for key in ["left", "right"]:
            page.mouse.down(button=key)
        for key in ["left", "right"]:
            page.mouse.up(button=key)
    page.wait_for_timeout(250)
    for key in ["w", "ArrowUp", "Space", "Enter"]:
        page.keyboard.up(key)
    page.keyboard.press("Escape")
    button("Tiếp tục chơi").click()
    expect(canvas).to_be_focused()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="msedge", headless=True)
    page = browser.new_page(viewport={"width":1280, "height":800})
    page.set_default_timeout(25000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    for test, args in [(caro, ()), (block, (False,)), (block, (True,)), (chaos, ()), (tank, (2,)), (tank, (3,))]:
        print(test.__name__, args, flush=True)
        test(*args)
        assert not errors, errors
    browser.close()
    print("PASS")
