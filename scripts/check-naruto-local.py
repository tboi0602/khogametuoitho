"""Capture Local selection and combat for manual review on the local Worker."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
Path(".wrangler").mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="msedge",headless=True,args=["--enable-unsafe-swiftshader"])
 p=b.new_page(viewport={"width":800,"height":600})
 p.on("response",lambda r:print("HTTP",r.status,r.url.split("?")[0][-75:]) if r.status>=400 else None)
 p.on('pageerror',lambda e:print(str(e)[:100]))
 base=os.getenv("GAME_HUB_URL","http://127.0.0.1:8796").rstrip("/")
 p.goto(base+"/games/bleach-vs-naruto/player/index.html?mode=local")
 c=p.context.new_cdp_session(p)
 # Playwright sends End (35) by default. Simulate Num Lock on (97).
 def numpad():
  for k in ["keyDown","keyUp"]:
   c.send("Input.dispatchKeyEvent",dict(type=k,key="1",code="Numpad1",windowsVirtualKeyCode=97,nativeVirtualKeyCode=97,isKeypad=True))
   p.wait_for_timeout(115)
 p.evaluate("window.addEventListener('keydown',e=>console.log('KEY',e.code,e.key,e.keyCode,e.location),true)")
 p.on("console",lambda m:print(m.text) if m.text.startswith("KEY") else None)
 p.wait_for_function("!document.getElementById('progress') || document.getElementById('progress').offsetWidth===0",timeout=180000)
 p.wait_for_timeout(30000)
 p.mouse.click(26,30)
 for i in range(10):
  p.wait_for_timeout(2300)
  p.screenshot(path=f".wrangler/dl{i}.png")
  if i<2:
   p.keyboard.press("s",delay=90)
   p.wait_for_timeout(420)
  p.keyboard.press("j",delay=100)
  if i>=2:numpad()
 for j in range(12):
  p.wait_for_timeout(10000)
  print('load step',j)
  p.screenshot(path=f".wrangler/dloading{j}.png")
 for i,key in enumerate(["d","ArrowLeft","j","Numpad1"]):
  if key=="Numpad1":numpad()
  else:p.keyboard.down(key)
  p.wait_for_timeout(660)
  p.screenshot(path=f".wrangler/dl{10+i}.png")
  if key!="Numpad1":p.keyboard.up(key)
 b.close()
