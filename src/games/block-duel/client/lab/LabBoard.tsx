"use client";
import {useEffect,useRef} from "react";
import type {State} from "../../logic/types";
import {drawBoard} from "../rendering/board";
import styles from "./lab.module.css";

export default function LabBoard({state,label,preview=false}:{state:State;label:string;preview?:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{if(canvas.current) drawBoard(canvas.current,preview ? {...state,status:"won"} : state,!preview);},[state,preview]);
  return <figure className={styles.board}><figcaption>{label}</figcaption><canvas ref={canvas} width={300} height={600} aria-label={`${label}. ${state.pieces} khối đã đặt, ${state.lines} hàng đã xóa.`}/></figure>;
}
