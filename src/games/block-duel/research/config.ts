import {DEFAULT_WEIGHTS} from "./policy";

export type Split="train"|"validation"|"test";
export type ResearchConfig={schema:1;maxPieces:number;seeds:Record<Split,number[]>;teacherWeights:number[];training:{epochs:number;learningRate:number;seed:number}};
export function parseConfig(raw:unknown):ResearchConfig {
  const c=raw as ResearchConfig;
  if(c?.schema!==1||!Number.isInteger(c.maxPieces)||c.maxPieces<1||c.maxPieces>10000) throw new Error("maxPieces must be 1..10000");
  const all:number[]=[];
  for(const split of ["train","validation","test"] as const) {
    const seeds=c.seeds?.[split];
    if(!Array.isArray(seeds)||!seeds.length||seeds.length>1000||!seeds.every(seed=>Number.isInteger(seed)&&seed>=0&&seed<=2147483647)) throw new Error(`Invalid seeds for ${split}`);
    all.push(...seeds);
  }
  if(new Set(all).size!==all.length) throw new Error("Seeds must be unique across train, validation and test");
  if(Array.isArray(c.teacherWeights)&&[6,8].includes(c.teacherWeights.length)) c.teacherWeights=[...c.teacherWeights,...Array(DEFAULT_WEIGHTS.length-c.teacherWeights.length).fill(0)];
  if(!Array.isArray(c.teacherWeights)||c.teacherWeights.length!==DEFAULT_WEIGHTS.length||!c.teacherWeights.every(Number.isFinite)) throw new Error("Expected ten finite teacher weights (legacy six/eight also supported)");
  if(!c.training||!Number.isInteger(c.training.epochs)||c.training.epochs<1||c.training.epochs>1000||!Number.isFinite(c.training.learningRate)||c.training.learningRate<=0||c.training.learningRate>1||!Number.isInteger(c.training.seed)||c.training.seed<0||c.training.seed>2147483647) throw new Error("Invalid training settings");
  return c;
}
