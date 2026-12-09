
import LmsSessionGate from "../../../shared/components/LmsSessionGate.jsx";

export default function StudentProtectedRoute({ children }) {
  return <LmsSessionGate role="student">{children}</LmsSessionGate>;
}
