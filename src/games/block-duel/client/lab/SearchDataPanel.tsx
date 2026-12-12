"use client";
import {useState} from "react";
import {createSearchDataRun,type SearchDataRun} from "../../research/search-data";
import type {LabSample} from "../../research/lab-data";
import styles from "./lab.module.css";

export default function SearchDataPanel({samples,run,loaded,busy,running,onStart,onPause,onNotice}:{samples:LabSample[];run:SearchDataRun|null;loaded:boolean;busy:boolean;running:boolean;onStart:(run:SearchDataRun)=>void;onPause:()=>void;onNotice:(text:string)=>void}) {
  const [count,setCount]=useState(500),[seed,setSeed]=useState(2001),[depth,setDepth]=useState(3);
  const available=5000-samples.length,remaining=run ? run.target-run.created : 0;
  const resume=()=>{
    if(!run) return;
    const reserved=new Set(run.reservedSeeds);
    for(const sample of samples) if(sample.source!=="search"||sample.search?.runId!==run.id) reserved.add(sample.seed);
    onStart({...run,reservedSeeds:[...reserved]});
  };
  return <section className={styles.benchmark} aria-labelledby="search-data-heading">
    <h2 id="search-data-heading">Tạo dữ liệu từ tìm kiếm</h2>
    <p>Bộ tìm kiếm giếng phải làm thầy: thử nhiều nước có hold rồi lưu quyết định tốt nhất. Mẫu có nguồn riêng, giữ nguyên các nước bạn chơi và tự sửa. 80% train, 20% validation theo seed; bỏ qua seed đã có dữ liệu.</p>
    {run&&remaining>0&&<p>Tiếp tục dùng cấu hình đã lưu trong tiến độ bên dưới. Các ô sau chỉ áp dụng khi tạo lượt mới.</p>}
    <div className={styles.sessionBar}>
      <label>Số mẫu tìm kiếm<input type="number" min={10} max={available} value={count} disabled={busy} onChange={e=>setCount(Number(e.target.value))}/></label>
      <label>Seed tìm kiếm bắt đầu<input type="number" min={0} max={2147483647} value={seed} disabled={busy} onChange={e=>setSeed(Number(e.target.value))}/></label>
      <label>Tìm trước để tạo mẫu<select value={depth} disabled={busy} onChange={e=>setDepth(Number(e.target.value))}><option value={3}>3 khối · cân bằng</option><option value={4}>4 khối · tính lâu hơn</option></select></label>
      <button className="button primary" disabled={!loaded||busy||!Number.isInteger(count)||count<10||count>available} onClick={()=>{
        try {onStart(createSearchDataRun(crypto.randomUUID(),count,seed,[...new Set(samples.map(s=>s.seed))],{depth,width:8}));}
        catch(error) {onNotice(error instanceof Error ? error.message : "Không tạo được lượt mới.");}
      }}>{run&&remaining>0 ? "Tạo lượt mới · giữ mẫu đã có" : "Tạo dữ liệu từ tìm kiếm"}</button>
    </div>
    {run&&<div className={styles.searchProgress}>
      <label>Tiến độ tìm kiếm · {run.created}/{run.target} mẫu<progress value={run.created} max={run.target}/></label>
      <p role="status">{running ? "Đang tạo" : remaining===0 ? "Đã hoàn tất" : "Đã dừng · có thể tiếp tục"} · {run.train} train / {run.validation} validation · {run.quads} lần xóa 4 hàng · {run.holds} lần hold.</p>
      <p>Seed {run.seed} · đã đặt {run.state?.pieces??0} khối trong ván này · tính trước {run.options.depth} khối.</p>
      <div className={styles.actions}>{running ? <button onClick={onPause}>Dừng tạo mẫu tìm kiếm</button> : remaining>0&&<button disabled={!loaded||busy||remaining>available} onClick={resume}>Tiếp tục tạo mẫu tìm kiếm</button>}</div>
      {!running&&remaining>available&&<p>Không đủ chỗ cho {remaining} mẫu còn lại. Bạn có thể tạo lượt mới ít mẫu hơn; dữ liệu đã hoàn tất vẫn được giữ.</p>}
    </div>}
    <p className={styles.scopeNote}>Còn chỗ cho {available} mẫu. Mỗi nước hoàn tất được tự lưu cùng tiến độ; đợi ít nhất một giây sau khi dừng trước khi tải lại trang. Có thể tiếp tục sau khi mở lại Lab trên cùng trình duyệt. Tạo lượt mới chỉ thay tiến độ đang dở, không xóa mẫu cũ. Việc tạo mẫu chưa train model.</p>
  </section>;
}
