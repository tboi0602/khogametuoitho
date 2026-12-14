"""Cold/warm Edge startup on a local Worker. CDP values are simulated."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, subprocess, sys

Path(".wrangler").mkdir(exist_ok=True)
label = sys.argv[1] if len(sys.argv)>1 else "latest"
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="msedge",headless=True,args=["--autoplay-policy=no-user-gesture-required","--enable-unsafe-swiftshader"])
    p=browser.new_page(viewport={"width":800,"height":600})
    p.on("pageerror",lambda e: print("Error",str(e)[:150]))
    p.on("response",lambda r:print("HTTP",r.status,r.url) if r.status>=400 else None)
    p.goto("http://127.0.0.1:8796/api/releases")
    c=p.context.new_cdp_session(p)
    c.send("Network.enable")
    c.send("Network.emulateNetworkConditions",{"offline":False,"latency":100,"downloadThroughput":4000000,"uploadThroughput":1000000})
    if "--profile" in sys.argv:
        startup=Path("public/games/bleach-vs-naruto/player/startup.js").read_text()
        startup=startup.replace("let blob, type", "(window.assetsRead??=[]).push([name,performance.now()]); let blob, type")
        p.route("**/player/startup.js",lambda r:r.fulfill(body=startup,content_type="text/javascript"))
    results=[]
    for run in ("cold","warm"):
        p.set_content("<body style='margin:0'></body>")
        if "--lobby" in sys.argv:
            esbuild=next(Path("node_modules/.pnpm").glob("esbuild@*/node_modules/esbuild"))
            subprocess.run(["node","-e", """
require(process.argv[1]).buildSync({
  entryPoints:['src/games/bleach-vs-naruto/client/lobby-load.ts'],
  bundle:true,globalName:'lobby',outfile:'.wrangler/lobby.js'
})""",str(esbuild.resolve())],check=True)
            p.add_script_tag(path=".wrangler/lobby.js")
            p.evaluate("window.warm=lobby.prepareLobby(AbortSignal.timeout(30000)); void 0")
            p.wait_for_timeout(8000)
        p.evaluate("""()=>{
          window.start=performance.now();window.elapsed=null
          window.onmessage=e=>{if(e.data?.[0]==='READY'&&!elapsed)window.elapsed=performance.now()-start}
          const f=document.createElement('iframe')
          f.src='/games/bleach-vs-naruto/player/index.html?mode=host&server=1'
          f.style='border:0;width:800px;height:600px'
          document.body.append(f)
        }""")
        p.wait_for_function("elapsed>0",timeout=130000)
        elapsed=p.evaluate("elapsed")
        entries=p.frames[-1].evaluate("""()=>performance.getEntriesByType('resource').map(r=>[r.name.split('/player/').pop(),Math.round(r.startTime),Math.round(r.responseEnd),r.transferSize])""")
        if "--lobby" in sys.argv:
            lobby=p.evaluate("performance.getEntriesByType('resource').filter(r=>r.name.includes('/packs/start-')).map(r=>r.transferSize)")
            print("lobby bytes",sum(lobby))
            assert not any("packs/start-" in r[0] for r in entries)
            p.evaluate("performance.clearResourceTimings()")
        print(run,round(elapsed),"ms",sum(r[3] for r in entries),"bytes",len(entries),"requests")
        if "--profile" in sys.argv:
            assets=p.frames[-1].evaluate("window.assetsRead")
            Path(".wrangler/reads-"+run+".json").write_text(json.dumps(assets))
        results.append(dict(run=run,elapsed=elapsed,entries=entries))
        Path(".wrangler/measure-"+label+".json").write_text(json.dumps(results))
        p.evaluate("document.querySelector('iframe').remove()")
        p.wait_for_timeout(1000)
    browser.close()
