import { useEffect, useState } from "react";
import { beats, classify, COMBOS, suggest, type Card } from "../../logic/cards";
import type { PlayerView, TurnAction } from "../../logic/protocol";
import { CardFace, cardLabel } from "./CardFace";
import { TableSeats } from "./TableSeats";
import styles from "../table.module.css";

function TurnClock({ remainingMs, receivedAt }: { remainingMs: number; receivedAt: number }) {
  const getTime = () => Math.max(0, Math.ceil((remainingMs - (performance.now() - receivedAt)) / 1000));
  const [time, setTime] = useState(getTime);
  useEffect(() => {
    let timer: number | undefined;
    const update = () => {
      const ms = Math.max(0, receivedAt + remainingMs - performance.now());
      const seconds = Math.ceil(ms / 1000);
      setTime(seconds);
      if (seconds) timer = window.setTimeout(update, Math.ceil(ms - (seconds - 1) * 1000));
    };
    const left = Math.max(0, remainingMs + receivedAt - performance.now());
    timer = window.setTimeout(update, Math.ceil(left % 1000 || (left > 0 ? 1000 : 0)));
    return () => window.clearTimeout(timer);
  }, [remainingMs, receivedAt]);
  return <time className={styles.clock} data-urgent={time <= 5} aria-label={`Còn ${time} giây`}>{time}s</time>;
}

export function Board({ view, send, receivedAt }: { view: PlayerView; send: (action: TurnAction) => void; receivedAt: number }) {
  const { match } = view;
  const [selected, setSelected] = useState<Card[]>([]);
  const [bySuit, setBySuit] = useState(false);
  const [notice, setNotice] = useState("");
  const hand = [...match.hand].sort((a, b) => bySuit ? a % 4 - b % 4 || a - b : a - b);
  const me = match.players.find(({ id }) => id === view.you);
  const inTurn = match.turn === view.you;
  const table = match.table?.combo ?? null;
  const eligibleOutside = view.settings.outside === "on" && !!table && match.table?.player !== view.you;
  const cards = selected.filter((card) => hand.includes(card));
  const turnName = match.players.find(({ id }) => id === match.turn)?.name;
  const actorName = match.players.find(({ id }) => id === match.table?.player)?.name;
  const toggle = (card: Card) => {
    setNotice("");
    setSelected((current) => current.includes(card) ? current.filter((item) => item !== card) : [...current, card]);
  };
  const selectionError = () => {
    const combo = classify(cards);
    if (!combo) return "Chọn một tổ hợp hợp lệ.";
    if (!inTurn && !eligibleOutside) return "Chưa đến lượt bạn.";
    if (!inTurn && combo.kind !== "fourPairs") return "Ngoài lượt chỉ được chặt bằng bốn đôi thông.";
    if (match.required !== null && !cards.includes(match.required)) return `Lượt đầu phải có ${cardLabel(match.required)}.`;
    if (table && !beats(combo, table)) return "Tổ hợp này không chặn được bài trên bàn.";
    return null;
  };
  const playError = selectionError();
  const move = (type: "play" | "pass") => {
    if (type === "play" && playError) return;
    setNotice("");
    const turn = { number: match.number, revision: match.revision };
    send(type === "play" ? { type, cards, ...turn } : { type, ...turn });
  };
  const hint = () => {
    const suggested = suggest(hand, table, match.required, !inTurn);
    setSelected(suggested);
    setNotice(suggested.length ? "Đã chọn bài gợi ý." : "Bạn không có tổ hợp chặn hợp lệ.");
  };
  return <section className={styles.board} aria-label="Bàn Tiến Lên">
    <header className={styles.boardHeader}>
      <div><p className="kicker">Ván {match.number}</p><h2>{inTurn ? "Đến lượt bạn" : `Lượt của ${turnName}`}</h2></div>
      {!match.result && <TurnClock key={receivedAt} receivedAt={receivedAt} remainingMs={match.remainingMs} />}
    </header>
    <div className={styles.table} data-players={match.players.length}>
      <TableSeats view={view} />
      <div className={styles.trick} key={match.revision}>
        {table ? <>
          <p className={styles.trickCaption}><strong>{COMBOS[table.kind]}</strong><span>{actorName}</span></p>
          <div className={styles.played}>{table.cards.map((card) => <span key={card} aria-label={cardLabel(card)}><CardFace card={card} /></span>)}</div>
        </> : <div className={styles.emptyTable}><span aria-hidden="true">♠</span><p>{match.result ? "Bàn đã chốt điểm" : "Mở vòng mới"}</p></div>}
      </div>
    </div>
    {!match.result && me && <div className={styles.controls}>
      <div className={styles.handMeta}><strong>Bài của bạn · {hand.length} lá</strong><span>{match.required !== null ? `Mở đầu bằng ${cardLabel(match.required)}` : me.place ? `Bạn đã về hạng ${me.place}` : `${cards.length} lá đã chọn`}</span></div>
      <div className={styles.hand}>
        {hand.map((card) => <button type="button" key={card} className={styles.cardButton} onClick={() => toggle(card)}
          aria-label={cardLabel(card)} aria-pressed={cards.includes(card)}><CardFace card={card} /></button>)}
      </div>
      <div className={styles.actions}>
        <div className="button-row">
          <button type="button" className="button secondary" onClick={() => setBySuit(!bySuit)} disabled={!hand.length}>Xếp theo {bySuit ? "giá trị" : "chất"}</button>
          <button type="button" className="button secondary" onClick={hint} disabled={!hand.length || (!inTurn && !eligibleOutside)}>Gợi ý</button>
        </div>
        <div className="button-row">
          <button type="button" className="button secondary" onClick={() => move("pass")} disabled={!hand.length || !inTurn || !table}>Bỏ lượt</button>
          <button type="button" className="button primary" onClick={() => move("play")} disabled={playError !== null}>{inTurn ? "Đánh bài" : "Chặt bài"}</button>
        </div>
      </div>
      <p className={styles.notice} aria-live="polite">{(cards.length > 0 && playError) || view.error || notice}</p>
    </div>}
  </section>;
}
