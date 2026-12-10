export const studentSections = {
  progress: {
    label: "Tiến độ học tập",
    links: [
      { path: "/bai-nop", label: "Bài nộp" },
      { path: "/bang-diem", label: "Bảng điểm" },
      { path: "/bang-xep-hang", label: "Bảng xếp hạng ẩn danh" },
    ],
  },
  analysis: {
    label: "Phân tích học tập",
    links: [
      { path: "/ho-so-hanh-vi", label: "Hồ sơ hành vi" },
      { path: "/phan-tich-quiz", label: "Phân tích lỗi sai Quiz" },
      { path: "/thoi-gian-hoc", label: "Thời gian học" },
      { path: "/phan-tich", label: "Power BI" },
      { path: "/co-van-ai", label: "Cố vấn AI", requiresAIKey: true },
    ],
  },
};
