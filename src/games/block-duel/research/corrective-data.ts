import {newEpisode,placements,type Placement} from "./environment";
import {chooseModel} from "./model-decision";
import {sampleFromChoice,validSeed,type LabModel,type LabSample} from "./lab-data";
import {seededRandom} from "./policy";
import {searchTeachingStyle,type TeachingStyle} from "./teaching-style-search";
import type {SearchOptions} from "./right-well-search";
import type {State} from "../logic/types";

export type CorrectiveOptions={runId:string;seed:number;maxPieces:number;perSeed:number;recordEvery:number;interventionRate:number;search:SearchOptions;style:TeachingStyle};
type Record={sample:LabSample;priority:number;bin:number};
type TeacherSelector=(state:State,choices:Placement[])=>string;

// Every decision is checked by the OFFLINE teacher. Only the data-collection
// trajectory receives interventions; standalone player inference is untouched.
export function correctiveEpisode(student:LabModel,options:CorrectiveOptions,teacher?:TeacherSelector) {
 const {seed,maxPieces,perSeed,recordEvery,interventionRate,runId}=options;
 if(!validSeed(seed)||typeof runId!=="string"||!runId||runId.length>100||!Number.isInteger(maxPieces)||maxPieces<1||maxPieces>2000||!Number.isInteger(perSeed)||perSeed<1||perSeed>100||!Number.isInteger(recordEvery)||recordEvery<1||recordEvery>50||!Number.isFinite(interventionRate)||interventionRate<0||interventionRate>1||![3,4].includes(options.search?.depth)||options.search.width!==8)throw new Error("Invalid corrective curriculum.");
 const random=seededRandom(seed^0x6d2b79f5),records:Record[]=[];let state=newEpisode(seed),disagreements=0,interventions=0,criticalInterventions=0,quads=0,openWell=0;
 while(state.status==="playing"&&state.pieces<maxPieces){
  const choices=placements(state),studentIndex=chooseModel(student.model,state,choices),teacherId=teacher ? teacher(state,choices) : searchTeachingStyle(state,options.search,options.style).choiceId,teacherIndex=choices.findIndex(c=>c.id===teacherId);
  if(teacherIndex<0)throw new Error("Teacher choice missing from engine placements.");
  const proposed=choices[studentIndex],expert=choices[teacherIndex],different=proposed.id!==expert.id;
  const holes=(proposed.features[1]-expert.features[1])*240,right=(proposed.features[6]-expert.features[6])*24,lost=proposed.features[5]>expert.features[5];
  const beforeHeight=state.board.reduce((max,row,y)=>row.some(Boolean) ? Math.max(max,24-y) : max,0);
  const critical=different&&(lost||holes>1e-6||(right>1e-6&&beforeHeight<=12));
  const intervene=different&&(critical||random()<interventionRate),behavior=intervene ? teacherIndex : studentIndex;
  disagreements+=different ? 1 : 0;interventions+=intervene ? 1 : 0;criticalInterventions+=critical ? 1 : 0;
  if(different||state.pieces%recordEvery===0){
   const sample:LabSample={...sampleFromChoice(seed,state,choices,teacherIndex),source:"search",search:{runId,depth:options.search.depth,width:options.search.width,recovery:true,studentId:student.id,behaviorChoice:choices[behavior].id}};
   const priority=(lost ? 1000 : 0)+Math.max(0,holes)*20+Math.max(0,right)*5+Math.max(0,expert.features[7]-proposed.features[7])*8+Math.max(0,(proposed.features[3]-expert.features[3])*24)*2+(different ? 1 : 0)+random()*.01;
   records.push({sample,priority,bin:Math.floor(state.pieces/100)});
  }
  const choice=choices[behavior];quads+=choice.features[7]===1 ? 1 : 0;state=choice.state;openWell+=state.board.every(r=>!r[9]) ? 1 : 0;
 }
 // Keep difficult examples throughout the full episode, rather than stopping
 // collection after the first quota and losing all late-game corrections.
 const bins=Math.ceil(maxPieces/100),quota=Math.max(1,Math.floor(perSeed/bins)),selected=new Map<string,Record>();
 for(let bin=0;bin<bins;bin++)for(const r of records.filter(r=>r.bin===bin).sort((a,b)=>b.priority-a.priority).slice(0,quota))if(selected.size<perSeed)selected.set(r.sample.id,r);
 for(const r of [...records].sort((a,b)=>b.priority-a.priority))if(selected.size<perSeed)selected.set(r.sample.id,r);
 const samples=[...selected.values()].sort((a,b)=>a.sample.step-b.sample.step).map(r=>r.sample);
 return {samples,metrics:{seed,pieces:state.pieces,status:state.status,quads,openWellRate:openWell/Math.max(1,state.pieces),disagreements,interventions,criticalInterventions,checkedEveryDecision:true}};
}
