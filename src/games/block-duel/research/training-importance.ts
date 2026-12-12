import type {LabSample} from "./lab-data";

export function trainingImportance(sample:Pick<LabSample,"source"|"search">,personalWeight:number,correctiveWeight=1) {
 if(["human","played","correction"].includes(sample.source))return personalWeight;
 return sample.source==="search"&&sample.search?.recovery ? correctiveWeight : 1;
}
