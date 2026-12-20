import { Fragment, useEffect, useId, useRef, type ReactNode } from "react";
import { List } from "@phosphor-icons/react";
import s from "./game-dialog.module.css";

export function MenuTrigger({ open }: { open(): void }) {
  return <button className={s.trigger} aria-label="Mở menu điều khiển" aria-haspopup="dialog" onClick={open}><List /><span>Menu</span></button>;
}

export function KeyGuide({ rows }: { rows: [string, string][] }) {
  return <dl className={s.keys}>{rows.map(([keys, action]) =>
    <Fragment key={keys}><dt>{keys.split(" ").map(key => <kbd key={key}>{key}</kbd>)}</dt><dd>{action}</dd></Fragment>
  )}</dl>;
}

export function GameDialog({ caption, title, close, children, actions }: {
  caption: string; title: string; close(): void; children: ReactNode; actions: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className={s.dialog} aria-labelledby={heading} onCancel={e => { e.preventDefault(); close(); }}>
    <header><small>{caption}</small><h1 id={heading}>{title}</h1></header>
    <div className={s.body}>{children}</div>
    <footer className={s.actions}>{actions}</footer>
  </dialog>;
}
