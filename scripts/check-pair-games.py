"""Exercise the deployed phase 3 preview via two independent Edge contexts."""
from playwright.sync_api import sync_playwright, expect
import os

base = os.getenv("GAME_HUB_URL", "https://khogametuoitho-phase3-test.vinh-vo28022005.workers.dev").rstrip("/")


def click(page, name):
    page.get_by_role("button", name=name, exact=True).first.click()


def run(game, browser):
    url = base + "/play/?game=" + game + "&mode="
    pages = [browser.new_page(viewport={"width": 1360, "height": 840}) for _ in range(2)]
    errors = []
    for p in pages:
        p.set_default_timeout(30000)
        p.on("pageerror", lambda error: errors.append(str(error)))
        p.add_init_script("""window.snapshot=null
          window.WebSocket=class extends WebSocket {
            constructor(...args){
              super(...args)
              if(this.url.includes("/api/pair/")) {
                window.gameSocket=this
                this.addEventListener("message", e=>{
                  const [kind,value]=JSON.parse(e.data)
                  if(kind==="snapshot")window.snapshot=value.view
                })
              }
            }
          }""")
    a, b = pages
    try:
        a.goto(url+"create")
        a.locator("input[autocomplete=nickname]").fill("Alpha")
        click(a,"Tạo phòng mới")
        code = a.locator(".room-code-block strong").inner_text()
        b.goto(url+"join&room="+code)
        b.locator("input[autocomplete=nickname]").fill("Beta")
        click(b,"Vào phòng")
        click(b,"Tôi đã sẵn sàng")
        click(a,"Tôi đã sẵn sàng")
        click(a,"Bắt đầu trận")
        for p in pages:
            p.wait_for_function("snapshot?.phase==='playing'")
        print(game,"started")
        for i,p in enumerate(pages):
            peer=pages[1-i]
            p.context.set_offline(True)
            try:
                p.evaluate("window.gameSocket.close()")
                expect(peer.get_by_text("Chờ P"+str(i+1)+" nối lại",exact=False)).to_be_visible(timeout=11000)
                before=peer.evaluate("JSON.stringify(snapshot)")
                peer.wait_for_timeout(1800)
                assert before==peer.evaluate("JSON.stringify(snapshot)")
            finally:
                p.context.set_offline(False)
            for q in pages:
                expect(q.locator('aside[role=alert]')).to_have_count(0,timeout=18000)
            if game=="block-duel":
                p.keyboard.press("Space")
                p.wait_for_function("snapshot.own.pieces>=1")
            print("resumed",i)
        if game=="caro":
            for move in range(9):
                p=pages[move%2]
                board=p.get_by_label("Bàn cờ Caro vô hạn")
                board.scroll_into_view_if_needed()
                rect=board.bounding_box()
                p.mouse.click(rect["x"]+rect["width"]/2+38*(move//2),
                              rect["y"]+rect["height"]/2+38*(move%2))
                for q in pages:
                    q.wait_for_function("n=>snapshot.moveCount===n",arg=move+1,timeout=7000)
            assert a.evaluate("snapshot")==b.evaluate("snapshot")
            for p in pages:
                expect(p.get_by_role("heading",name="Alpha thắng!")).to_be_visible()
            click(b,"Chơi ván mới")
            for p in pages:
                p.wait_for_function("snapshot.round===2&&snapshot.moveCount===0")
            click(a,"Đầu hàng")
            click(a,"Xác nhận đầu hàng")
            for p in pages:
                expect(p.get_by_role("heading",name="Beta thắng!")).to_be_visible()
        else:
            for number in range(1,4):
                a.wait_for_function("n=>snapshot.round===n && snapshot.phase==='playing'",arg=number)
                for _ in range(18):
                    a.keyboard.press("Space")
                for q in pages:
                    q.wait_for_function("n=>snapshot.round===n && ['round-end','finished'].includes(snapshot.phase)",arg=number)
                assert b.evaluate("snapshot.wins")==number
                print("Round",number,"awarded to Beta")
            for p in pages:
                click(p,"Tái đấu")
            for p in pages:
                p.wait_for_function("snapshot.series===2&&snapshot.phase==='playing'")
            click(a,"Bỏ cuộc")
            for p in pages:
                p.wait_for_function("snapshot.phase==='finished'")
            assert a.evaluate("snapshot.winner")==b.evaluate("snapshot.player.id")
            click(b,"Tái đấu")
            b.wait_for_function("snapshot.rematch")
            click(a,"Tái đấu")
            for p in pages:
                p.wait_for_function("snapshot.series===3&&snapshot.phase==='playing'")
        assert not errors, errors
        print("PASS",game)
    finally:
        for i,p in enumerate(pages):
            print(i,p.locator("body").inner_text()[:280])
            p.screenshot(path=f".wrangler/{game}{i}.png")
            p.context.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="msedge",headless=True,args=["--disable-background-timer-throttling","--disable-renderer-backgrounding"])
    for game in ["block-duel"] if os.getenv("ONLY_BLOCK") else ["caro","block-duel"]:
        run(game,browser)
    browser.close()
