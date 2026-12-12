// Relative teacher costs have no per-state value offset. Tied best moves are
// interchangeable; only inferior moves must stay below a best move by margin.
function constraints(scores:readonly number[],targets:readonly number[]) {
 if(!scores.length||scores.length!==targets.length)throw new Error("Mismatched teacher margins.");
 const top=Math.max(...targets);let anchor=targets.indexOf(top);
 targets.forEach((v,i)=>{if(v>=top-1e-9&&scores[i]>scores[anchor])anchor=i;});
 return {anchor,divisor:Math.max(1,scores.length-1),gaps:targets.map(v=>Math.min(20,Math.max(0,top-v)))};
}
export function teacherMarginLoss(scores:readonly number[],targets:readonly number[]) {
 const {anchor,divisor,gaps}=constraints(scores,targets);let loss=0;
 gaps.forEach((gap,i)=>{if(gap<=1e-9)return;const e=gap-(scores[anchor]-scores[i]);if(e>0)loss+=e<=1 ? .5*e*e : e-.5;});
 return loss/divisor;
}
export function teacherMarginDeltas(scores:readonly number[],targets:readonly number[]) {
 const {anchor,divisor,gaps}=constraints(scores,targets),deltas=scores.map(()=>0);
 gaps.forEach((gap,i)=>{if(gap<=1e-9)return;const e=gap-(scores[anchor]-scores[i]);if(e>0){const d=Math.min(1,e)/divisor;deltas[i]+=d;deltas[anchor]-=d;}});
 return deltas;
}
