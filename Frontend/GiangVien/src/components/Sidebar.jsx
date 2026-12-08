import {
  Home,
  BookOpen,
  ChartNoAxesCombined,
  CalendarDays,
  Bell,
  CircleHelp,
  ClipboardCheck,
  Award,
  Sparkles,
} from "lucide-react";
import DluSidebar from "../../../shared/components/DluSidebar";
import { IS_ASSIGNMENT_MANAGEMENT_ENABLED } from "../config/featureFlags";

const menuItems = [
  { path: "/", label: "Tổng quan", icon: Home },
  { path: "/khoa-hoc", label: "Khóa học", icon: BookOpen },
  ...(IS_ASSIGNMENT_MANAGEMENT_ENABLED
    ? [{ path: "/quan-ly-bai-tap", label: "Quản lý bài tập", icon: ClipboardCheck }]
    : []),
  { path: "/cham-diem", label: "Mô phỏng điểm", icon: Award },
  { path: "/phan-tich", label: "Phân tích học tập", icon: ChartNoAxesCombined },
  { path: "/ai-studio", label: "AI Studio", icon: Sparkles },
  { path: "/lich", label: "Lịch giảng dạy", icon: CalendarDays },
  { path: "/tin-nhan", label: "Thông báo", icon: Bell },
  { path: "/ho-tro", label: "Trợ giúp", icon: CircleHelp },
];

export default function Sidebar() {
  return <DluSidebar items={menuItems} storageKey="dluSidebarCollapsed" />;
}
