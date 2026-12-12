import {it,expect} from "vitest";
import {trainingImportance} from "./training-importance";

it("weights corrective teacher data separately while keeping human choices authoritative",()=>{
 const search={runId:"fixture",depth:4,width:8,recovery:true,studentId:"student",behaviorChoice:"choice"};
 for(const source of ["human","played","correction"] as const)expect(trainingImportance({source,search},5,3)).toBe(5);
 expect(trainingImportance({source:"search",search},5,3)).toBe(3);
 expect(trainingImportance({source:"search",search},5)).toBe(1);
 expect(trainingImportance({source:"search",search:{...search,recovery:false}},5,3)).toBe(1);
 expect(trainingImportance({source:"generated"},5,3)).toBe(1);
});
