import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <main>
      <SiteHeader />
      <section className="state-page">
        <p className="kicker">Không tìm thấy</p>
        <h1>Phòng này không có trong ký ức.</h1>
        <p>Đường dẫn có thể đã sai hoặc phiên chơi đã kết thúc.</p>
        <Link className="button primary" href="/">Về trang chủ</Link>
      </section>
    </main>
  );
}
