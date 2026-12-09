
import LmsSessionGate from "../../../shared/components/LmsSessionGate.jsx";

export default function ProtectedRoute({ children }) {
  return <LmsSessionGate role="teacher">{children}</LmsSessionGate>;
}
