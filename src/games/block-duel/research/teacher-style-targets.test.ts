import {it,expect} from "vitest";
import {rightWellTeacherRow,teacherNumericIdentity} from "./teacher-style-targets";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice} from "./lab-data";
import {teacherProbabilities} from "./distillation-targets";

it("shapes offline teacher values in the same units as recorded features without changing demonstrations",()=>{
 const state=newEpisode(201),sample={...sampleFromChoice(201,state,placements(state),0),source:"search" as const},before=JSON.stringify(sample),scores=sample.candidates.map(()=>100);
 const row=rightWellTeacherRow(sample,scores);
 row.values.forEach((q,i)=>expect(q).toBe(100-8*24*sample.candidates[i].features[6]-10*240*sample.candidates[i].features[1]));
 expect(JSON.stringify(sample)).toBe(before);expect(scores.every(q=>q===100)).toBe(true);
 expect(teacherProbabilities({...sample,source:"played"},{values:new Map([[sample.id,row]]),temperature:2})).toBeUndefined();
 const other={...row,id:"another"};expect(teacherNumericIdentity([row,other])).toBe(teacherNumericIdentity([other,row]));
 expect(()=>rightWellTeacherRow(sample,[])).toThrow();
});
