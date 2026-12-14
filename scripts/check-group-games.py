"""Exercise the local phase 4 preview via independent Edge contexts."""
from playwright.sync_api import sync_playwright, expect
import os

base = os.getenv("GAME_HUB_URL", "http://127.0.0.1:8796").rstrip("/")


def click(page, name):
    page.get_by_role("button", name=name, exact=True).first.click()


def run(game, browser, count):
    url = base + "/play/?game=" + game + "&mode="
    pages = [browser.new_page(viewport={"width": 1360, "height": 840}) for _ in range(count)]
    errors = []
    for p in pages:
        p.set_default_timeout(20000)
        if base.startswith("http://127.0.0.1:"):
            # Wrangler local does not bind HUB. Only direct host candidates work here.
            p.route("**/api/ice-servers/",lambda route:route.fulfill(json={"iceServers":[
                {"urls":"turn:127.0.0.1:3478","username":"local","credential":"local"}]}))
        p.on("pageerror", lambda error: errors.append(str(error)))
        p.add_init_script("""window.rev=0; window.snapshot=null
          window.WebSocket=class extends WebSocket {
            constructor(...args){
              super(...args)
              if(this.url.includes("/api/pair/")) {
                window.gameSocket=this
                this.addEventListener("message", e=>{
                  const [kind,value]=JSON.parse(e.data)
                  if(kind==="snapshot"){window.snapshot=value.view;window.rev=value.revision}
                })
              }
            }
          }""")
    a, b = pages[:2]
    try:
        a.goto(url+"create")
        a.locator("input[autocomplete=nickname]").fill("Alpha")
        click(a,"Tạo phòng mới")
        code = a.locator(".room-code-block strong").inner_text()
        for i,guest in enumerate(pages[1:]):
            guest.goto(url+"join&room="+code)
            guest.locator("input[autocomplete=nickname]").fill(["Beta","Gamma","Delta"][i])
            click(guest,"Vào phòng")
            guest.locator(".room-code-block strong").wait_for()
        for guest in pages[1:]:
            click(guest,"Tôi đã sẵn sàng")
        click(a,"Tôi đã sẵn sàng")
        click(a,"Bắt đầu trận")
        if game=="tank-maze":
            for i,p in enumerate(pages):
                p.get_by_role("option",name=["Tank xanh","Tank đỏ","Luffy","Zoro"][i]).click()
                click(p,"Xác nhận nhân vật")
        for p in pages:
            p.wait_for_function("!!snapshot")
        if game=="tank-maze":
            for p in pages:
                assert p.evaluate("snapshot.tanks.map(t=>t.character)")==["green","red","luffy","zoro"][:count]
        if game=="tien-len":
            assert set(a.evaluate("snapshot.match.hand")).isdisjoint(b.evaluate("snapshot.match.hand"))
        if count>2:
            # Drop the host's entire page, including its WebRTC lobby connection.
            a.close()
            for peer in pages[1:]:
                rev=peer.evaluate("window.rev")
                peer.wait_for_function("n=>window.rev>n+5",arg=rev,timeout=8000)
                expect(peer.locator('aside[role=alert]')).to_have_count(0)
            assert not errors,errors
            print("PASS host exit",game,count)
            return
        for i,p in enumerate(pages):
            peer=pages[1-i]
            p.context.set_offline(True)
            try:
                p.evaluate("window.gameSocket.close()")
                expect(peer.get_by_text("Chờ P"+str(i+1)+" nối lại",exact=False)).to_be_visible(timeout=11000)
            finally:
                p.context.set_offline(False)
            for q in pages:
                expect(q.locator('aside[role=alert]')).to_have_count(0,timeout=18000)
        assert not errors,errors
        print("PASS",game)
    finally:
        for i,p in enumerate(pages):
            if p.is_closed():continue
            print(i,p.locator("body").inner_text()[:280])
            p.screenshot(path=f".wrangler/{game}{i}.png")
            p.context.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="msedge",headless=True,args=["--disable-background-timer-throttling","--disable-renderer-backgrounding"])
    for game in os.getenv("GAMES","tien-len chaos-world tank-maze").split():
        run(game,browser,int(os.getenv("SEATS","2")))
    browser.close()
