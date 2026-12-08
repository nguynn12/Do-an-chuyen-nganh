import { BookOpen, ChartNoAxesCombined, CircleHelp, Globe } from "lucide-react";
import DluQuickLinks from "../../../../shared/components/DluQuickLinks";

const items = [
  { label: "Moodle DLU", icon: Globe, href: "https://lms.dlu.edu.vn", external: true },
  { label: "Phân tích học tập", icon: ChartNoAxesCombined, path: "/phan-tich" },
  { label: "Khóa học", icon: BookOpen, path: "/khoa-hoc" },
  { label: "Hỗ trợ kỹ thuật", icon: CircleHelp, path: "/ho-tro" },
];

export default function QuickLinks() {
  return <DluQuickLinks items={items} />;
}
