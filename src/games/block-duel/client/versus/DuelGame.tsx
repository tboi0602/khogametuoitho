"use client";
import {ArrowLeft,Flag} from "@phosphor-icons/react";
import {useMemo} from "react";
import type {GameViewProps} from "@/core/game/client";
import {NetworkPing} from "@/components/NetworkPing";
import {pendingRows} from "../../logic/versus/garbage";
import type {Options} from "../options";
import {keyLabel} from "../options";
import PiecePreview from "../components/PiecePreview";
import ClearFeedback from "../components/ClearFeedback";
import KeyboardHelp from "../components/KeyboardHelp";
import TouchControls from "../components/TouchControls";
import OpponentBoards from "./OpponentBoards";
import MatchOverlay from "./MatchOverlay";
import MatchStandings from "./MatchStandings";
import {useDuel} from "./useDuel";
import {useGameFeedback} from "../feedback/useGameFeedback";
import SoundToggle from "../components/SoundToggle";
import styles from "../block-duel.module.css";

export default function DuelGame(props:GameViewProps<Options>) {
  const {view,stale,canvas,command,touch}=useDuel(props);
  const peers=useMemo(()=>props.players.filter(player=>player.id!==props.playerId).map(player=>player.id),[props.players,props.playerId]);
  const phase=view?.phase??"loading";
  const playing=phase==="playing"&&!stale&&!view?.eliminated;
  const pending=pendingRows(view?.pending??[]);
  const {canvas:effectsCanvas,sound,toggleSound}=useGameFeedback(view?.own??null,`${props.matchId}:${view?.series??0}:${view?.round??0}`,view?.received??0,pending,phase==="countdown" ? Math.ceil(view?.nextIn??0) : 0);
  const disconnected=view?.opponents.filter(opponent=>opponent.disconnected&&!opponent.withdrawn)??[];
  return <main className={styles.game}>
    <header className={styles.header}><button onClick={props.onExit}><ArrowLeft size={19}/> Rời phòng</button><h1>Block Duel <span>{view?.total??props.players.length} người · Chạm {view?.target??3}</span></h1><button disabled={phase==="finished"||phase==="loading"||view?.withdrawn} onClick={()=>command.current("surrender")}><Flag size={18}/> Bỏ cuộc</button></header>
    <div className={styles.duelScore} aria-label="Tình hình trận đấu"><span>{view?.player.name??"Bạn"}</span><strong>{view?.wins??0}/{view?.target??3} thắng</strong><span>Còn {view?.alive??props.players.length}/{view?.total??props.players.length} người</span></div>
    {stale&&<p role="alert" className={styles.connectionNotice}>Chưa nhận trạng thái từ chủ phòng. Tạm khóa điều khiển, đang chờ kết nối…</p>}
    {disconnected.length>0&&phase!=="finished"&&<p role="status" className={styles.connectionNotice}>{disconnected.map(opponent=>opponent.player.name).join(", ")} mất kết nối; loại khỏi trận sau 5 giây.</p>}
    <section className={`${styles.arena} ${styles.duelArena}`} aria-label="Đấu xếp khối nhiều người">
      <aside className={styles.left}><div className={styles.preview}><h2>Giữ khối <kbd>{keyLabel(props.options.keys.hold)}</kbd></h2><PiecePreview kind={view?.own.held??null} dim={view?.own.heldUsed}/></div>
        <dl className={styles.stats}><div><dt>Ván</dt><dd>{view?.round??1}</dd></div><div><dt>Đã gửi</dt><dd>{view?.sent??0}</dd></div><div><dt>Triệt tiêu</dt><dd>{view?.cancelled??0}</dd></div></dl>
        <div className={styles.garbage} aria-label={`${pending} hàng rác đang chờ`}><strong>{pending}</strong><span>hàng rác chờ</span><div className={styles.garbageTrack}>{(view?.pending??[]).map((packet,index)=><span key={index} data-ready={packet.readyAt<=(view?.clock??0)} style={{flexGrow:packet.rows}}/>)}</div></div>
        <ClearFeedback state={view?.own??null}/>
      </aside>
      <div className={styles.board}><canvas ref={canvas} width="300" height="600" aria-label="Bàn xếp khối của bạn"/>
        <canvas ref={effectsCanvas} className={styles.effectsCanvas} aria-hidden="true"/>
        <MatchOverlay view={view} playerId={props.playerId} onRematch={()=>command.current("rematch")} onExit={props.onExit}/>
      </div>
      <aside className={`${styles.right} ${styles.duelRight}`}><div className={styles.preview}><h2>Tiếp theo</h2>{(view?.own.queue.slice(0,5)??[]).map((kind,index)=><PiecePreview key={index} kind={kind}/>)}</div></aside>
      <OpponentBoards opponents={view?.opponents??[]} target={view?.target??3}/>
    </section>
    <p className={styles.targetHint}>Rác tự động chia mục tiêu · Hạn chế dồn vào người vừa nhận rác.</p>
    <TouchControls playing={playing} input={{press:(action,source)=>touch.current.press(action,source),release:source=>touch.current.release(source)}}/>
    <KeyboardHelp options={props.options} online/>
    <div className={styles.duelFooter}><SoundToggle enabled={sound} onToggle={toggleSound}/><span>Online không tạm dừng khi đổi tab.</span>{props.transport&&<NetworkPing transport={props.transport} sessionId={props.sessionId} matchId={props.matchId} host={props.mode==="host"} peers={peers}/>}</div>
    <MatchStandings view={view} playerId={props.playerId}/>
  </main>;
}
