export const WORD_CATEGORIES = [
  { id: "dong-vat", label: "Động vật" },
  { id: "thuc-vat", label: "Thực vật & Quả" },
  { id: "do-an-viet", label: "Đồ ăn Việt" },
  { id: "do-an-the-gioi", label: "Đồ ăn Thế giới" },
  { id: "do-uong", label: "Đồ uống" },
  { id: "do-dung", label: "Đồ dùng gia đình" },
  { id: "quan-ao", label: "Quần áo & Phụ kiện" },
  { id: "phuong-tien", label: "Phương tiện" },
  { id: "nghe-nghiep", label: "Nghề nghiệp" },
  { id: "co-the", label: "Cơ thể" },
  { id: "thien-nhien", label: "Thiên nhiên" },
  { id: "dia-diem", label: "Địa điểm" },
  { id: "the-thao", label: "Thể thao & Giải trí" },
  { id: "nhac-cu", label: "Nhạc cụ & Đồ chơi" },
  { id: "truong-hoc", label: "Trường học" },
  { id: "van-hoa-viet", label: "Văn hoá & Lễ hội" },
] as const;

export type WordCategoryId = (typeof WORD_CATEGORIES)[number]["id"];

export const ALL_CATEGORY_IDS: readonly WordCategoryId[] = WORD_CATEGORIES.map((c) => c.id);

export const CATEGORY_LABELS: Record<WordCategoryId, string> = Object.fromEntries(
  WORD_CATEGORIES.map((c) => [c.id, c.label]),
) as Record<WordCategoryId, string>;

export function isWordCategoryId(value: unknown): value is WordCategoryId {
  return typeof value === "string" && (ALL_CATEGORY_IDS as readonly string[]).includes(value);
}
