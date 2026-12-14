"use client";
import { policyNow, refreshPolicy } from "@/core/release/client";
import { canPlay } from "@/core/release/policy";

import {useEffect,useRef,useState} from "react";
import {ArrowLeft,ArrowClockwise,Pause,Play,ArrowsOut,Gear,X} from "@phosphor-icons/react";
import type {GameViewProps} from "@/core/game/client";
import GameAvatar from "@/components/GameAvatar";
import {createGameRuntime} from "@/core/game/runtime";
import {blockRules} from "../logic/rules";
import {gravityInterval,type Action,type State} from "../logic/engine";
import { DRILLS } from "../logic/drills";
import type {TouchInput} from "./input-sources";
import {bindControls} from "./controls";
import {keyLabel,type Options} from "./options";
import {drawBoard} from "./rendering/board";
import PiecePreview from "./components/PiecePreview";
import ClearFeedback from "./components/ClearFeedback";
import KeyboardHelp from "./components/KeyboardHelp";
import TouchControls from "./components/TouchControls";
import {useGameFeedback} from "./feedback/useGameFeedback";
import SoundToggle from "./components/SoundToggle";
import styles from "./block-duel.module.css";

export function formatTime(seconds:number) {return `${Math.floor(seconds/60).toString().padStart(2,"0")}:${(seconds%60).toFixed(2).padStart(5,"0")}`;}
export default function BlockDuelGame({options,seed,players,playerId,sessionId,matchId,onExit}:GameViewProps<Options>) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const touch=useRef<TouchInput>({press:()=>{},release:()=>{}});
  const dispatch=useRef<(action:Action)=>void>(()=>{});
  const [view,setView]=useState<State|null>(null);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [pinned,setPinned]=useState(false);
  const [fullscreen,setFullscreen]=useState(false);
  const [best,setBest]=useState<number|null>(null);
  useEffect(()=>{
    let current:State;
    let saved=false;
    let publishedStatus:State["status"]|undefined;
    const runtime=createGameRuntime({allowAction: action => action !== "restart" || canPlay(policyNow(), "block-duel", options.mode === "sprint" ? "sprint" : "local-1"),rules:blockRules,mode:"local",players,playerId,sessionId,matchId,settings:{mode:options.mode,seed,drill:options.drill},random:()=>0,onView:(state)=>{
      current=state;
      publishedStatus=state.status;
      if(canvas.current) drawBoard(canvas.current,state);
      if(state.status==="won" && !saved) {
        saved=true;
        try {const previous=Number(localStorage.getItem("kgt-block-duel-sprint-best"));const next=previous>0 ? Math.min(previous,state.elapsed) : state.elapsed;localStorage.setItem("kgt-block-duel-sprint-best",String(next));setBest(next);}catch{}
      }
      // Runtime state is mutable; React receives its own small view snapshot.
      setView({...state,queue:[...state.queue]});
    }});
    const controls=bindControls(options,action=>runtime.dispatch(action),()=>current?.status==="playing",()=>options.sdf==="infinity" ? 1 : gravityInterval(current)*1000/options.sdf);
    touch.current={press:controls.press,release:controls.release};
    dispatch.current=async action=>{
      if (action === "restart" && !canPlay(await refreshPolicy(), "block-duel", options.mode === "sprint" ? "sprint" : "local-1")) return;
      controls.clear();
      if(action==="restart") saved=false;
      if((action==="start" || action==="restart") && document.activeElement instanceof HTMLElement) document.activeElement.blur();
      runtime.dispatch(action==="down" && options.sdf==="infinity" ? "sonic" : action);runtime.publish();
    };
    let raf=0,last=performance.now(),accumulator=0,lastPublish=0;
    const frame=(now:number)=>{
      accumulator+=Math.min((now-last)/1000,.1);last=now;
      controls.update(now);
      while(accumulator>=1/60) {runtime.step(1/60,now);accumulator-=1/60;}
      if(publishedStatus!==current.status || (current.status==="playing" && now-lastPublish>=50)) {runtime.publish();lastPublish=now;}
      else if(canvas.current && current.status==="playing") drawBoard(canvas.current,current);
      raf=requestAnimationFrame(frame);
    };
    raf=requestAnimationFrame(frame);
    return ()=>{cancelAnimationFrame(raf);touch.current={press:()=>{},release:()=>{}};controls.dispose();runtime.dispose();dispatch.current=()=>{};};
  },[options,seed,players,playerId,sessionId,matchId]);
  useEffect(()=>{try{const saved=Number(localStorage.getItem("kgt-block-duel-sprint-best"));if(saved>0 && Number.isFinite(saved)) {
    // Browser-only preference is read after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(saved);
  }}catch{}},[]);
  const {canvas:effectsCanvas,sound,toggleSound}=useGameFeedback(view,`${matchId}:${seed}`);
  const status=view?.status ?? "ready";
  const playing=status==="playing";
  const ended=status==="won"||status==="lost";
  const drill=options.mode==="practice" && options.drill!=="none" ? DRILLS[options.drill] : null;
  return <main className={`${styles.game} ${fullscreen ? styles.fullscreen : ""}`} onClick={event => {
    // Pointer clicks leave a focused button swallowing the next gameplay keys.
    // Keep keyboard navigation focus for Enter/Space and assistive technology.
    if (event.detail && event.target instanceof Element) event.target.closest("button")?.blur();
  }}>
    <header className={styles.header}><button onClick={onExit}><ArrowLeft size={19}/> Về sảnh</button><h1><GameAvatar game="block-duel"/> Block Duel <span>{options.mode==="sprint" ? "Sprint 40" : "Luyện tập"}</span></h1><div><button disabled={ended} onClick={()=>dispatch.current(playing ? "pause" : "start")} aria-label={playing ? "Tạm dừng" : "Tiếp tục"}>{playing ? <Pause size={21}/> : <Play size={21}/>}</button><button onClick={()=>dispatch.current("restart")} aria-label="Chơi lại"><ArrowClockwise size={21}/></button><button onClick={()=>setSettingsOpen((value)=>!value)} aria-label="Cài đặt"><Gear size={21}/></button></div></header>
    <div className={`${styles.gameLayout} ${settingsOpen ? styles.withSettings : ""}`}><section className={styles.arena} aria-label="Màn chơi xếp khối">
      <aside className={styles.left}><div className={styles.preview}><h2>Giữ khối <kbd>{keyLabel(options.keys.hold)}</kbd></h2><PiecePreview kind={view?.held??null} dim={view?.heldUsed}/></div>
        <dl className={styles.stats}><div><dt>Thời gian</dt><dd>{formatTime(view?.elapsed??0)}</dd></div><div><dt>{options.mode==="sprint" ? "Hàng còn lại" : "Hàng đã xóa"}</dt><dd>{options.mode==="sprint" ? Math.max(0,40-(view?.lines??0)) : view?.lines??0}</dd></div><div><dt>Điểm</dt><dd>{view?.score??0}</dd></div><div><dt>Khối / giây</dt><dd>{view?.elapsed ? (view.pieces/view.elapsed).toFixed(2) : "0.00"}</dd></div></dl>
        {options.mode==="sprint" && <p className={styles.best}>Kỷ lục máy này<br/><strong>{best ? formatTime(best) : "Chưa có"}</strong></p>}
        <ClearFeedback state={view}/>
      </aside>
      <div className={styles.board}>
        <canvas ref={canvas} width="300" height="600" aria-label="Bàn chơi 10 cột, 20 hàng. Dùng bàn phím hoặc các nút bên dưới để xếp khối."/>
        <canvas ref={effectsCanvas} className={styles.effectsCanvas} aria-hidden="true"/>
        {!playing && <div className={styles.overlay} role="status"><h2>{status==="ready" ? "Sẵn sàng?" : status==="paused" ? "Tạm dừng" : status==="won" ? "Đủ 40 hàng!" : "Hết chỗ rồi!"}</h2><p>{status==="ready" ? "Xếp khối. Xóa hàng. Tìm nhịp của bạn." : status==="paused" ? "Tiếp tục khi bạn đã sẵn sàng." : `${view?.lines??0} hàng · ${formatTime(view?.elapsed??0)}`}</p><button className="button primary" onClick={()=>dispatch.current(ended ? "restart" : "start")}>{ended ? "Chơi lại" : status==="ready" ? "Bắt đầu" : "Tiếp tục"}<Play size={18} weight="fill"/></button>{!ended && <small>hoặc nhấn Enter</small>}</div>}
      </div>
      <aside className={styles.right}><div className={styles.preview}><h2>Tiếp theo</h2>{(view?.queue.slice(0,5)??[]).map((kind,i)=><PiecePreview key={i} kind={kind}/>)}</div><p className={styles.tip}>Bóng viền cho biết vị trí khối sẽ đáp.</p></aside>
    </section>{settingsOpen && <aside className={`${styles.settingsPanel} ${pinned ? styles.settingsPinned : ""}`}><header><h2>Cài đặt</h2><button onClick={()=>setSettingsOpen(false)} aria-label="Đóng"><X size={19}/></button></header><div className={styles.settingsButtons}><button onClick={()=>setPinned((value)=>!value)}>{pinned ? "Bỏ ghim" : "Ghim bên phải"}</button><button onClick={()=>setFullscreen((value)=>!value)}><ArrowsOut size={17}/> {fullscreen ? "Thu nhỏ game" : "Toàn màn hình"}</button><button onClick={()=>dispatch.current("restart")}>Chơi lại</button></div><div className={styles.settingsSound}><SoundToggle enabled={sound} onToggle={toggleSound}/></div><h3>Hướng dẫn thao tác</h3><KeyboardHelp options={options}/>{drill && <p className={styles.settingsDrill}><strong>{drill.label}</strong><br/><kbd>{keyLabel(options.keys.down)}</kbd> Xuống mềm · <kbd>{keyLabel(options.keys[drill.rotation])}</kbd> Xoay · <kbd>{keyLabel(options.keys.drop)}</kbd> Chốt</p>}<p className={styles.settingsNote}>Mở bảng này để xem phím tắt. Ghim để giữ cố định bên phải khi chơi.</p></aside>}</div>
    <TouchControls playing={playing} input={{press:(action,source)=>touch.current.press(action,source),release:source=>touch.current.release(source)}}/>
  </main>;
}
