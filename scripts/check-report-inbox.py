"""Use only on a disposable Worker with a local admin token and no GitHub secret."""
import os
from playwright.sync_api import sync_playwright,expect
base="http://127.0.0.1:8796"
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="msedge",headless=True)
 p=b.new_page()
 p.set_default_timeout(6000)
 errors=[]
 p.on("pageerror",lambda error:errors.append(str(error)))
 def change(key,opened):
  res=p.request.put(base+"/api/releases/admin",headers={"Authorization":"Bearer "+os.environ["RELEASE_ADMIN_TOKEN"]},data=dict(game="caro",key=key,open=opened,version="test",evidence="local integration only"))
  assert res.ok,res.status
 change("local-2",True)

 try:
  p.goto(base+"/play/?game=caro&mode=local")
  p.get_by_role("button",name="Bắt đầu trận local").click()
  expect(p.locator("canvas").first).to_be_visible()
  p.get_by_role("button",name="Báo lỗi",exact=True).click()
  p.locator("dialog textarea").fill("local automated test")
  p.get_by_role("button",name="Gửi báo cáo").click()
  expect(p.locator("dialog [role=status]")).to_contain_text("Đã gửi")
  rows=p.request.get(base+"/api/reports/admin",headers={"Authorization":"Bearer "+os.environ["RELEASE_ADMIN_TOKEN"]}).json()
  assert any(r["note"]=="local automated test" and r["mode"]=="local-2" for r in rows)
  assert not errors,errors
  print("PASS")
 finally:
  change("local-2",False)
  b.close()
