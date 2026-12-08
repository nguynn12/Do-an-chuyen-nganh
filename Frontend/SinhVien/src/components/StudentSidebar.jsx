import {
  Home,
  BookOpen,
  CheckCircle2,
  Award,
  Clock,
  BarChart3,
  Compass,
  MessagesSquare,
  Sparkles,
} from "lucide-react";
import DluSidebar from "../../../shared/components/DluSidebar";
import { useAIKey } from "../context/AIKeyContext";
import { clearAuthStorage } from "../services/studentAuth";

const menuItems = [
  { path: "/", label: "Tổng quan", icon: Home },
  { path: "/khoa-hoc", label: "Khóa học", icon: BookOpen },
  { path: "/ho-so-hanh-vi", label: "Hồ sơ hành vi", icon: Compass },
  { path: "/bai-nop", label: "Bài nộp", icon: CheckCircle2 },
  { path: "/bang-diem", label: "Bảng điểm", icon: Award },
  { path: "/thoi-gian-hoc", label: "Thời gian học", icon: Clock },
  { path: "/phan-tich", label: "Phân tích Power BI", icon: BarChart3 },
  { path: "/dien-dan", label: "Diễn đàn", icon: MessagesSquare },
];

export default function StudentSidebar() {
  const { isConfigured, setIsModalOpen } = useAIKey();
  const items = [
    ...menuItems,
    {
      path: "/co-van-ai",
      label: "Cố vấn AI",
      icon: Sparkles,
      status: isConfigured ? "Đã kết nối" : "Chưa cài đặt khóa",
      connected: isConfigured,
      onClick: isConfigured ? undefined : () => setIsModalOpen(true),
    },
  ];

  const handleLogout = () => {
    clearAuthStorage();
    window.location.href = "/";
  };

  return <DluSidebar items={items} storageKey="dluStudentSidebarCollapsed" onLogout={handleLogout} />;
}
