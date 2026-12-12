// Huber regression preserves the teacher's cost differences even when both
// moves would have effectively zero probability in a softmax target.
export function teacherScoreLoss(scores:readonly number[],targets:readonly number[]) {
 if(!scores.length||scores.length!==targets.length)throw new Error("Mismatched teacher score targets.");
 return scores.reduce((n,s,i)=>{const e=Math.abs(s-targets[i]);return n+(e<=1 ? .5*e*e : e-.5);},0)/scores.length;
}
export function teacherScoreDeltas(scores:readonly number[],targets:readonly number[]) {
 if(!scores.length||scores.length!==targets.length)throw new Error("Mismatched teacher score targets.");
 return scores.map((s,i)=>Math.max(-1,Math.min(1,s-targets[i]))/scores.length);
}
