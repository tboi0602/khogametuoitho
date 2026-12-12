"use client";
import {useState} from "react";
import type {LabSample} from "../../research/lab-data";
import styles from "./lab.module.css";

export default function QuickDataPanel({samples,disabled,onGenerate}:{samples:LabSample[];disabled:boolean;onGenerate:(count:number,seed:number,reserved:number[])=>void}) {
  const [count,setCount]=useState(500),[seed,setSeed]=useState(1001);
  const available=5000-samples.length;
  return <section className={styles.benchmark} aria-labelledby="quick-heading">
    <h2 id="quick-heading">Tạo nhanh · chừa giếng bên phải</h2>
    <p>Bot ưu tiên để trống cột ngoài cùng bên phải, xếp các cột còn lại và dùng khối I xóa 4 hàng. Đây là nhãn do bot tạo; bạn vẫn có thể sửa cách đặt rồi train lại theo ý mình.</p>
    <div className={styles.sessionBar}>
      <label>Số mẫu<input type="number" min={50} max={available} value={count} onChange={e=>setCount(Number(e.target.value))}/></label>
      <label>Seed bắt đầu<input type="number" min={0} max={2147483647} value={seed} onChange={e=>setSeed(Number(e.target.value))}/></label>
      <button className="button primary" disabled={disabled||available<50||!Number.isInteger(count)||count<50||count>available||!Number.isInteger(seed)||seed<0||seed>2147483647} onClick={()=>onGenerate(count,seed,[...new Set(samples.map(s=>s.seed))])}>Tạo mẫu theo giếng phải</button>
    </div>
    <p className={styles.scopeNote}>80% mẫu train, 20% validation, tách theo seed. Bỏ qua seed đã có để giữ nhãn bạn tự tạo. Bot tạo mẫu có hold nhưng chỉ xét một nước; chế độ tìm kiếm nhiều nước nằm ở bước Xem & đánh giá. Còn chỗ cho {available.toLocaleString("vi-VN")} mẫu.</p>
  </section>;
}
