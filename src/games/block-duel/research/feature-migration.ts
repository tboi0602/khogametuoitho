// Old web samples encode the pre-placement board in their stable ID, and
// the landing cells in each candidate ID. Recover the two new features
// exactly; never guess a right-well feature or erase existing labels.
export function upgradeFeatures(features:number[],sampleId:string,candidateId:string) {
  if(features.length===10) return [...features];
  // Legacy data had no hold actions and therefore no held I.
  if(features.length===8) return [...features,0,0];
  const encoded=sampleId.split(":")[2];
  if(!encoded||!/^[IJLOSTZG.]{240}$/.test(encoded)) throw new Error("Không đọc được bàn của mẫu cũ để nâng cấp đặc trưng.");
  const board=Array.from({length:24},(_,y)=>Array.from({length:10},(_,x)=>encoded[y*10+x]!=="."));
  const points=candidateId.split(";").map(pair=>pair.split(",").map(Number));
  if(points.length!==4||new Set(points.map(p=>p.join(","))).size!==4||points.some(p=>p.length!==2||!p.every(Number.isInteger)||p[0]<0||p[0]>9||p[1]<0||p[1]>23||board[p[1]][p[0]])) throw new Error("Vị trí đặt của mẫu cũ không hợp lệ.");
  for(const [x,y] of points) board[y][x]=true;
  const remaining=board.filter(row=>!row.every(Boolean));
  return [...features,remaining.filter(row=>row[9]).length/24,features[4]===1 ? 1 : 0,0,0];
}
