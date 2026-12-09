import { BarChart3, CheckCircle2, Home, MessagesSquare } from "lucide-react";
import DluSidebar from "../../../shared/components/DluSidebar";
import { studentSections } from "../navigation/studentSections";
import { clearAuthStorage } from "../services/studentAuth";

const { progress, analysis } = studentSections;
const menuItems = [
  { path: "/", label: "Tổng quan", icon: Home, matchPaths: ["/khoa-hoc"] },
  { path: progress.links[0].path, label: progress.label, icon: CheckCircle2, matchPaths: progress.links.map(({ path }) => path) },
  { path: analysis.links[0].path, label: analysis.label, icon: BarChart3, matchPaths: analysis.links.map(({ path }) => path) },
  { path: "/dien-dan", label: "Diễn đàn", icon: MessagesSquare },
];

export default function StudentSidebar() {
  const handleLogout = () => {
    clearAuthStorage();
    window.location.replace("/login");
  };

  return <DluSidebar items={menuItems} storageKey="dluStudentSidebarCollapsed" onLogout={handleLogout} />;
}
