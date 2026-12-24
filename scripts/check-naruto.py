from playwright.sync_api import sync_playwright
import json, subprocess, sys
from pathlib import Path
esbuild = next(Path("node_modules/.pnpm").glob("esbuild@*/node_modules/esbuild"))
Path(".wrangler").mkdir(exist_ok=True)
subprocess.run(["node","-e", """
require(process.argv[1]).buildSync({
  entryPoints:['scripts/naruto/duo-check.js'],
  define:{'process.env.NEXT_PUBLIC_MATCH_TRANSPORT':JSON.stringify('preview-fight')},
  bundle:true,outfile:'.wrangler/bundle.js'
})""",str(esbuild.resolve())],check=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="msedge",headless=True,args=["--autoplay-policy=no-user-gesture-required","--disable-background-timer-throttling","--enable-unsafe-swiftshader"])
 p=b.new_page(viewport={"width":1216,"height":470})
 errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)[:500]))
 p.on("response",lambda r:print("HTTP",r.status,r.url) if r.status>=400 else None)
 p.on("console",lambda m:print(m.text[:500]) if m.type=="error" else None)
 c=p.context.new_cdp_session(p)
 c.send('Network.enable')
 c.on("Network.webSocketHandshakeResponseReceived",lambda e:print('STATUS',e['response']['status']))
 p.goto("http://127.0.0.1:8796/api/releases")
 p.set_content("<body></body>")
 p.route("**/player/index.html?*",lambda route:route.fulfill(path="public/games/bleach-vs-naruto/player/index.html",content_type="text/html"))
 if "--baseline" in sys.argv:
  previous=subprocess.check_output(["git","-c","safe.directory="+Path.cwd().as_posix(),"show","HEAD:public/games/bleach-vs-naruto/player/startup.js"])
  p.route("**/player/startup.js",lambda route:route.fulfill(body=previous,content_type="text/javascript"))
 soak="--soak" in sys.argv
 p.evaluate("value=>window.soak=value",soak)
 p.evaluate("value=>window.pollOnly=value","--poll-only" in sys.argv)
 p.evaluate("window.delayedSeat="+("0" if "--p1" in sys.argv else "1"))
 rtt=int(sys.argv[sys.argv.index("--rtt")+1]) if "--rtt" in sys.argv else 90
 p.evaluate("value=>window.testRtt=value",rtt)
 p.evaluate("value=>window.jitterTest=value","--jitter" in sys.argv)
 p.add_script_tag(path=".wrangler/bundle.js")
 def profile():
  heap=c.send('Runtime.getHeapUsage')
  print('heap MB', {key:round(val/1e6,1) for key,val in heap.items()})
 def snap(n):
  p.screenshot(path=".wrangler/d"+str(n)+".png")
  print(n,p.evaluate("()=>[data.ready,data.paired,data.log.slice(-3),data.sent.map(s=>s.slice(-1)),data.frames.map(s=>s.length)]"))
  Path(".wrangler/duo.json").write_text(json.dumps(p.evaluate("data")))
 def press(i,key,delay=90):
  p.mouse.click(i*600+20,30)
  p.keyboard.press(key,delay=delay)
 if "--cycles" in sys.argv:
  for cycle in range(3):
   if cycle:
    p.set_content("<body></body>")
    p.add_script_tag(path=".wrangler/bundle.js")
   p.wait_for_function("data.paired[0] && data.paired[1]",timeout=90000)
   p.wait_for_timeout(2500)
   for j in range(3):
    for i in range(2 if j<2 else 1): press(i,"j")
    p.wait_for_timeout(3200)
   p.wait_for_function("data.frames.every(side=>side.length>=150)",timeout=45000)
   for i in range(2): press(i,"u")
   p.wait_for_timeout(1200)
   print("match",cycle+1,"active")
   profile()
   p.goto("http://127.0.0.1:8796/api/releases")
   p.wait_for_timeout(1000)
   c.send("HeapProfiler.collectGarbage")
   print("after leaving")
   profile()
  b.close()
  assert not errors,errors
  sys.exit(0)
 p.wait_for_function("data.ready.every(Boolean) && data.ready.length===2 && data.ready[0]",timeout=70000)
 p.wait_for_function("data.paired[0] && data.paired[1]")
 p.wait_for_timeout(2600)
 snap(0)
 for j in range(3):
  for i in range(2 if j<2 else 1):press(i,"j")
  p.wait_for_timeout(3200)
  snap(j+1)
 for _ in range(5):
  if p.evaluate("data.log.some(x=>x[2]?.[0]==='SELECT'&&x[2]?.[1]===3)"):break
  for i in range(2):press(i,"j")
  p.wait_for_timeout(2000)
 p.wait_for_function("data.frames[0].length>=500",timeout=40000)
 snap(4)
 profile()
 for i,frame in enumerate(p.frames[1:]):
  entries=frame.evaluate("""performance.getEntriesByType('resource').filter(e=>e.name.includes('/assets/fighter/')||e.name.includes('/assets/map/')).map(e=>[e.name.split('/assets/').pop(),Math.round(e.startTime),Math.round(e.responseEnd)])""")
  print("asset timings",i,entries)
 for i in range(2):
  press(i,"a" if i else "d",800)
  press(i,"j")
  p.wait_for_timeout(600)
  snap(5+i)
 for seat in (1,0):
  p.evaluate("i=>dropSeat(i,3300)",seat)
  p.wait_for_timeout(1200)
  before=p.evaluate("data.frames.map(a=>a.length)")
  p.wait_for_timeout(1500)
  assert before==p.evaluate("data.frames.map(a=>a.length)")
  p.wait_for_function("n=>data.frames.every(a=>a.length>n+35)",arg=max(before),timeout=12000)
 groups=[]
 if "--matrix" in sys.argv:
  assert "--jitter" not in sys.argv
  for level in (60,80,90,100,120):
   p.evaluate("ms=>window.testRtt=ms",level)
   p.wait_for_timeout(1800)
   lower=p.evaluate("performance.now()")
   for k in range(24):
    press(k%2,"juioijou"[k%8],100)
    p.wait_for_timeout(335+k%5*11)
   groups.append((level,lower,p.evaluate("performance.now()")))
  p.evaluate("ms=>window.testRtt=ms",rtt)
  p.wait_for_timeout(1800)
 for j in range(155 if soak else 41):
  press(j%2,["j","u","i","o","k","d","u","j","o","i","a","k"][j%12],110 if j%12 not in (4,5,10,11) else 350)
  p.wait_for_timeout(700)
  if j%18==0:snap(10+j)
 if "--combo" in sys.argv:
  for i in range(2):
   p.mouse.click(i*600+20,30)
   direction="d" if i==0 else "a"
   p.keyboard.down(direction)
   p.keyboard.press("j",delay=90)
   p.keyboard.up(direction)
   p.wait_for_timeout(450)
   p.keyboard.press("l",delay=130)
   p.wait_for_timeout(600)
  for i in range(2):
   assert p.evaluate("i=>data.sent[i].some(r=>r[2]&8)",i), "movie did not sample dash"
   assert p.evaluate("i=>data.frames[i].some(r=>(r[2+i]&(i?128:64))&&(r[2+i]&32))",i)
 if "--duel" in sys.argv:
  p.wait_for_timeout(800)
  start=p.evaluate("window.duelStart=data.frames[0].length+12")
  p.wait_for_function("n=>data.sent.every(a=>a.at(-1)[1]>n+920)",arg=start,timeout=55000)
  profile()
  print("duel start", start)
 snap(7)
 profile()
 paints=p.evaluate("paint")
 gaps=sorted(y-x for x,y in zip(paints,paints[1:]))
 print("browser rAF Hz, p95/max gap ms",round((len(paints)-1)*1000/(paints[-1]-paints[0]),1),gaps[int(len(gaps)*.95)],max(gaps))
 data=p.evaluate("data")
 Path(".wrangler/duo.json").write_text(json.dumps(data))
 b.close()

assert not errors, errors
if "--poll-only" not in sys.argv:
 assert all(any(i==side for _,i,_ in data["early"]) for side in (0,1))
a,b=data["frames"]
n=min(len(a),len(b))
assert n>=(4500 if soak else 1500) and abs(len(a)-len(b))<10
assert all(a[i][1:]==b[i][1:] and a[i][1]==i for i in range(n))
assert all(any(sample[2] for sample in side) for side in data["sent"])
assert any(e[1]=="resume" for e in data["log"])
assert not any("Hủy trận" in str(e) for e in data["log"])
states=[{frame:state for _,frame,state in side} for side in data["states"]]
common=states[0].keys() & states[1].keys()
assert len(common)>=n//10-3
assert all(states[0][i]==states[1][i] for i in common)
assert all(n-max(side)<15 for side in states)
print("PASS",n,"ticks",len(common),"checkpoints, max tick gaps (ms)",
      [max(y[0]-x[0] for x,y in zip(side,side[1:])) for side in (a,b)])

selected=next(row[0] for row in data["log"] if len(row)>2 and isinstance(row[2],list) and row[2][:2]==["SELECT",3])
print("map to first tick (ms)",a[0][0]-selected)
for seat,side in enumerate(data["frames"]):
    gaps=sorted(y[0]-x[0] for x,y in zip(side,side[1:]) if y[0]-x[0]<3000)
    print("seat",seat+1,"p95/p99 gap ms",gaps[int(len(gaps)*.95)],gaps[int(len(gaps)*.99)])

# Time from DOM keydown to confirmed input, then the first engine sample past it.
for seat in (0,1):
    # Count rising edges, so a repeated action cannot hide a missed tap.
    for char,bit in zip('juio',[32,4,2,1]):
        count=sum(i==seat and k==char for _,i,k in data['presses'])
        stream=data['frames'][seat]
        if '--duel' in sys.argv: stream=stream[:start]
        edges=sum(bool(b[seat+2]&bit) and not a[seat+2]&bit for a,b in zip(stream,stream[1:]))
        assert count==edges,(seat,char,count,edges)
    by_level={level:[] for level,_,_ in groups}
    segments=[]
    confirmed=[]
    consumed=[]
    for t,i,key in data['presses']:
        if i!=seat: continue
        mask={'j':32,'u':4,'i':2,'o':1}[key]
        hit=next(((at,f) for at,f,x,y in data['frames'][i] if t<=at<t+1200 and (x,y)[i]&mask),None)
        assert hit, (i,key,t,'no confirmed action')
        confirmed.append(hit[0]-t)
        done=next(at for at,f,_ in data['sent'][i] if f>hit[1] and at>=hit[0])
        consumed.append(done-t)
        for level,lower,upper in groups:
            if lower<=t<upper: by_level[level].append(done-t)
        queued,sent,_=next(r for r in data["wire"][i] if t-3<=r[0]<=hit[0] and r[2]&mask)
        arrived=data["arrivals"][i][hit[1]]
        segments.append([queued-t,sent-queued,arrived-sent,hit[0]-arrived,done-hit[0]])
    from statistics import median
    for level,times in by_level.items():
        assert len(times)==12
        print("P",seat+1,"RTT",level,"median/max",median(times),max(times))
    print("seat",seat+1,"median ms to enqueue, outbound, local WS+server, inbound, engine",
          [median(x) for x in zip(*segments)])
    for label,samples in [('confirmed',confirmed),('consumed',consumed)]:
        samples.sort()
        print('seat',seat+1,label,len(samples),'p50/p95/max ms',median(samples),samples[int(len(samples)*.95)],max(samples))

if '--duel' in sys.argv:
    both=[r for r in a[start:start+900] if r[2]&r[3]&39]
    assert len(both)>25,len(both)
    print("overlapping action ticks",len(both))
    for side in data['sent']:
        times=[at for at,f,_ in side if start<=f<start+900]
        print("game steps per second",round(899000/(times[-1]-times[0]),1))
