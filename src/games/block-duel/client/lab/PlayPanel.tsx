"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {newEpisode,placements} from "../../research/environment";
import {choose,DEFAULT_WEIGHTS,RIGHT_WELL_WEIGHTS,score} from "../../research/policy";
import {validSeed,type LabModel,type LabSample} from "../../research/lab-data";
import {openReplayCorrection,type ReplayCorrection} from "../../research/replay-correction";
import type {State} from "../../logic/types";
import type {BenchmarkRow} from "./worker-protocol";
import {modelScores,chooseModel} from "../../research/model-decision";
import {useSearchPlayer} from "./useSearchPlayer";
import {DEFAULT_SEARCH,type SearchOptions,type SearchResult} from "../../research/right-well-search";
import LabBoard from "./LabBoard";
import LabPieceQueue from "./LabPieceQueue";
import ReplayCorrectionPanel from "./ReplayCorrectionPanel";
import styles from "./lab.module.css";

export default function PlayPanel({models,preferredId,busy,benchmarkRows,benchmarkName,onSelectModel,onBenchmark,onCancel,onNotice,onSaveCorrection}:{models:LabModel[];preferredId:string;busy:boolean;benchmarkRows:BenchmarkRow[];benchmarkName:string;onSelectModel:(id:string)=>void;onBenchmark:(model:LabModel,seeds:number[],maxPieces:number,search:SearchOptions|null,baseline?:LabModel|null)=>void;onCancel:()=>void;onNotice:(text:string)=>void;onSaveCorrection:(sample:LabSample)=>void}) {
  const [source,setSource]=useState(models.some(m=>m.id===preferredId) ? preferredId : "right-well"),[seedInput,setSeedInput]=useState("9011"),[seed,setSeed]=useState(9011);
  const [state,setState]=useState(()=>newEpisode(9011)),[running,setRunning]=useState(false),[speed,setSpeed]=useState(350),[trace,setTrace]=useState<State[]>(()=>[newEpisode(9011)]),[cursor,setCursor]=useState(0);
  const [testSeeds,setTestSeeds]=useState("9001,9002,9003"),[maxPieces,setMaxPieces]=useState(100);
  const [decisions,setDecisions]=useState<string[]>([]),[correction,setCorrection]=useState<ReplayCorrection|null>(null);
  const [solver,setSolver]=useState(models.find(m=>m.id===preferredId)?.model.kind==="neural-placement" ? "greedy" : "search"),[depth,setDepth]=useState(3);
  const [analyses,setAnalyses]=useState<({result:SearchResult;ms:number}|null)[]>([]);
  const {decide,cancel,thinking,error}=useSearchPlayer();
  const pause=useCallback(()=>{setRunning(false);cancel();},[cancel]);
  const analysis=cursor>0 ? analyses[cursor-1] : null;
  const model=models.find(m=>m.id===source),weights=model?.model.weights??(source==="right-well" ? RIGHT_WELL_WEIGHTS : DEFAULT_WEIGHTS);
  const baseline=models.find(m=>m.id===model?.baselineId)??models.filter(m=>m.model.kind==="linear-placement"&&!!model?.datasetId&&m.datasetId===model.datasetId).at(-1);
  const candidates=useMemo(()=>placements(state),[state]);
  const scoredState=(!running||solver==="search")&&cursor>0 ? trace[cursor-1] : state;
  const visibleCandidates=useMemo(()=>placements(scoredState),[scoredState]);
  const ranked=useMemo(()=>{const values=model ? modelScores(model.model,scoredState,visibleCandidates) : visibleCandidates.map(c=>score(c.features,weights));return values.map((value,index)=>({index,value})).sort((a,b)=>b.value-a.value);},[model,scoredState,visibleCandidates,weights]);
  const advance=useCallback(async()=>{
    if(state.status!=="playing"||state.pieces>=500) {setRunning(false);return;}
    if(source!=="heuristic"&&source!=="right-well"&&!model) {setRunning(false);onNotice("Hãy chọn lại một model hợp lệ.");return;}
    if(thinking) return;
    const plan=solver==="search" ? await decide(state,{...DEFAULT_SEARCH,depth},model?.model) : null;
    if(solver==="search"&&!plan) {setRunning(false);return;}
    const chosen=plan ? candidates.find(candidate=>candidate.id===plan.result.choiceId) : candidates[model ? chooseModel(model.model,state,candidates) : choose(candidates,weights)];
    if(!chosen) {setRunning(false);onNotice("Không tìm thấy nước đặt. Hãy mở lại ván.");return;}
    setAnalyses(previous=>[...previous,plan]);
    setState(chosen.state);setTrace(previous=>[...previous,chosen.state]);setDecisions(previous=>[...previous,chosen.id]);setCursor(trace.length);
    if(chosen.state.status!=="playing"||chosen.state.pieces>=500) setRunning(false);
  },[state,source,model,onNotice,candidates,weights,trace.length,thinking,solver,decide,depth]);
  useEffect(()=>{
    if(!running||thinking||busy) return;
    const timer=setTimeout(()=>{void advance();},speed);return ()=>clearTimeout(timer);
  },[advance,running,speed,thinking,busy]);
  useEffect(()=>{
    const visibility=()=>{if(document.hidden) pause();};
    window.addEventListener("blur",pause);document.addEventListener("visibilitychange",visibility);
    return ()=>{window.removeEventListener("blur",pause);document.removeEventListener("visibilitychange",visibility);};
  },[pause]);
  const reset=(nextSource=source)=>{
    const nextSeed=Number(seedInput);
    if(!seedInput.trim()||!validSeed(nextSeed)) {onNotice("Seed không hợp lệ.");return;}
    cancel();const initial=newEpisode(nextSeed);setRunning(false);setAnalyses([]);setSource(nextSource);onSelectModel(nextSource);setSeed(nextSeed);setState(initial);setTrace([initial]);setCursor(0);setDecisions([]);setCorrection(null);
  };
  const ended=state.status!=="playing"||state.pieces>=500;
  return <section aria-labelledby="play-heading">
    <div className={styles.sectionIntro}><h2 id="play-heading">Xem model đưa ra quyết định.</h2><p>Chạy chậm để quan sát, đi từng khối hoặc tua lại ván vừa xem. Chọn checkpoint khác để bắt đầu lại trên cùng seed.</p></div>
    <div className={styles.sessionBar}><label>Người chơi<select value={source} disabled={busy||!!correction} onChange={e=>reset(e.target.value)}><option value="right-well">Bot giếng phải · I xóa 4 hàng</option><option value="heuristic">Bot quy tắc · làm mốc</option>{models.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label><label>Seed xem thử<input type="number" min={0} max={2147483647} value={seedInput} onChange={e=>setSeedInput(e.target.value)}/></label><button disabled={!!correction} onClick={()=>reset()}>Mở lại ván</button></div>
    <div className={styles.playLayout}>
      <LabBoard state={trace[cursor]??state} label={`Seed ${seed} · khối ${cursor}/${state.pieces}`}/>
      <div className={styles.playControls}>
        <LabPieceQueue state={trace[cursor]??state}/>
        <label>Cách quyết định<select value={solver} disabled={running||thinking||busy||!!correction} onChange={e=>{setSolver(e.target.value);reset();}}><option value="search">Tìm kiếm nhiều nước · ưu tiên giếng phải</option><option value="greedy">Model tự chọn · không tìm kiếm</option></select></label>
        {solver==="search"&&<><label>Nhìn trước<select value={depth} disabled={running||thinking||busy||!!correction} onChange={e=>{setDepth(Number(e.target.value));reset();}}><option value={3}>3 khối · cân bằng</option><option value={4}>4 khối · tính lâu hơn</option></select></label><p className={styles.scopeNote}>{model ? "Tìm kiếm + sở thích từ model đã train." : "Tìm kiếm theo quy tắc giếng phải."} Dùng tối đa 5 khối tiếp theo đang hiện, có xét hold. Đây là tìm kiếm có giới hạn, chưa bảo đảm tìm được nước tốt nhất.</p></>}
        {thinking&&<p role="status">Đang xét các nước đặt và hold… Bạn có thể dừng hoặc mở lại ván.</p>}
        {error&&<p role="alert">{error}</p>}
        <h3>{source==="right-well" ? "Bot giếng phải" : source==="heuristic" ? "Bot quy tắc" : model?.name}</h3><p><strong>{state.lines}</strong> hàng · <strong>{state.pieces}</strong> khối · {state.status==="lost" ? "Đã top-out" : state.pieces>=500 ? "Đủ giới hạn 500 khối" : running ? "Đang chạy" : "Đã dừng"}</p>
        <div className={styles.actions}><button className="button primary" disabled={busy||ended||!!correction} onClick={()=>{if(running||thinking) pause();else setRunning(true);}}>{thinking&&!running ? "Dừng tìm kiếm" : running ? "Tạm dừng" : "Chạy tự động"}</button><button disabled={busy||thinking||running||ended||!!correction} onClick={advance}>Đặt một khối</button></div>
        <label>Tốc độ<select value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value={800}>Chậm · 0,8 giây/khối</option><option value={350}>Vừa · 0,35 giây/khối</option><option value={100}>Nhanh · 0,1 giây/khối</option></select></label>
        <label>Xem lại khối {cursor}/{state.pieces}<input type="range" min={0} max={trace.length-1} value={cursor} disabled={thinking||running||trace.length<2||!!correction} onChange={e=>setCursor(Number(e.target.value))}/></label>
        <button disabled={thinking||running||cursor<1||!!correction||busy} onClick={()=>{
          try{setRunning(false);setCorrection(openReplayCorrection(seed,trace,decisions,cursor,source));}catch(error){onNotice(error instanceof Error ? error.message : "Không mở được cách sửa.");}
        }}>Sửa cách đặt khối {cursor>0 ? cursor : "đang xem"}</button>
        <p className={styles.scopeNote}>Dừng ở khối N đã đặt, rồi sửa từ bàn trước khối N. Mẫu mới được lưu để train lại, không đổi replay đang xem.</p>
        <h3 className={styles.subheading}>{solver==="search" ? `Kết quả tìm kiếm · khối ${cursor}` : `Ba cách đặt có điểm cao nhất · khối ${!running&&cursor>0 ? cursor : state.pieces+1}`}</h3>
        {solver==="search" ? analysis ? <><p>{analysis.result.depth} khối · {analysis.result.expanded} phương án đã xét · {Math.round(analysis.ms)} ms. {analysis.result.usedHold ? "Nước này dùng hold." : "Nước này không hold."} Kế hoạch dự kiến {analysis.result.plannedQuads} lần xóa 4 hàng.</p><ol className={styles.rankings}>{analysis.result.ranked.slice(0,3).map(row=><li key={row.id}><span>Vị trí {visibleCandidates.findIndex(c=>c.id===row.id)+1}</span><strong>{row.value.toFixed(2)}</strong></li>)}</ol></> : <p>Đặt một khối để xem phương án được chọn sau khi tính nhiều nước.</p> : ranked.length ? <ol className={styles.rankings}>{ranked.slice(0,3).map(row=><li key={row.index}><span>Vị trí {row.index+1}</span><strong>{row.value.toFixed(3)}</strong></li>)}</ol> : <p>Ván đã kết thúc.</p>}
        <p className={styles.scopeNote}>Điểm này dùng để so sánh cách đặt trong cùng một lượt, không phải xác suất thắng. Xem lại không làm thay đổi ván; “Đặt một khối” tiếp tục từ khối mới nhất.</p>
      </div>
    </div>
    {correction&&<ReplayCorrectionPanel correction={correction} onSave={onSaveCorrection} onClose={()=>setCorrection(null)} onNotice={onNotice}/>}
    <section className={styles.benchmark} aria-labelledby="benchmark-heading"><h3 id="benchmark-heading">Đánh giá trên seed ngoài dữ liệu</h3><p>Model và bot mốc dùng cùng cách quyết định, seed và giới hạn khối. Khi bật tìm kiếm, bot mốc dùng quy tắc giếng phải, model góp thêm điểm ưu tiên. Tìm kiếm chậm hơn; nên thử 10–30 khối trước. Ván chạm giới hạn chưa được tính là sống vô hạn.</p>
      <div className={styles.sessionBar}><label>Seed đánh giá, cách nhau bởi dấu phẩy<input value={testSeeds} onChange={e=>setTestSeeds(e.target.value)} placeholder="9001,9002,9003"/></label><label>Khối tối đa mỗi ván<input type="number" min={10} max={500} value={maxPieces} onChange={e=>setMaxPieces(Number(e.target.value))}/></label><button disabled={busy||!model||!!correction||(model.model.kind==="neural-placement"&&!baseline)} onClick={()=>{
        pause();
        if(!model) return;
        const tokens=testSeeds.split(",").map(s=>s.trim());
        if(tokens.some(token=>!token)) {onNotice("Nhập các seed bằng số, cách nhau bởi dấu phẩy.");return;}
        onBenchmark(model,tokens.map(Number),maxPieces,solver==="search" ? {...DEFAULT_SEARCH,depth} : null,baseline);
      }}>Đánh giá model đang chọn</button>{busy&&<button onClick={onCancel}>Dừng tác vụ</button>}</div>
      {!model&&<p className={styles.empty}>Chọn model đã train trong danh sách “Người chơi” để đánh giá.</p>}
      {model?.model.kind==="neural-placement"&&<p>So sánh 4 chế độ trên cùng seed: neural tự chơi, tuyến tính cùng dữ liệu, tìm kiếm thuần và neural + tìm kiếm. {baseline ? `Đối chiếu: ${baseline.name}.` : "Cần nhập thêm checkpoint tuyến tính cùng bộ dữ liệu hoặc train neural mới để tạo cặp đối chiếu."}</p>}
      {benchmarkRows.length>0&&<div className={styles.tableScroll}><table><caption>Lượt đánh giá: {benchmarkName}</caption><thead><tr><th>Seed</th><th>Người chơi</th><th>Hàng</th><th>Xóa 4 hàng</th><th>Giếng trống</th><th>Hold</th><th>Khối</th><th>ms/khối</th><th>Kết thúc</th></tr></thead><tbody>{benchmarkRows.map(row=><tr key={`${row.seed}-${row.policy}`}><td>{row.seed}</td><th scope="row">{row.label}</th><td>{row.lines}</td><td>{row.quads}</td><td>{Math.round(row.openWellRate*100)}%</td><td>{row.holds}</td><td>{row.pieces}</td><td>{(row.decisionMs/Math.max(1,row.pieces)).toFixed(1)}</td><td>{row.capped ? "Chạm giới hạn" : "Top-out"}</td></tr>)}</tbody></table></div>}
    </section>
  </section>;
}
