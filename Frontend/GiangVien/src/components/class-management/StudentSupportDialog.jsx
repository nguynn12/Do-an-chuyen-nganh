import { useEffect, useRef, useState } from "react";
import { getStudentSupportFollowup, saveStudentSupportFollowup } from "../../services/teacherApi";
import "./StudentSupportDialog.css";

const emptyFollowup = { status: "pending", note: "", reviewDate: "" };

export default function StudentSupportDialog({ courseId, student, onClose }) {
  const dialog = useRef(null);
  const [followup, setFollowup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getStudentSupportFollowup(courseId, student.userKey, controller.signal)
      .then(({ followup: record }) => {
        if (!controller.signal.aborted) {
          setFollowup(record ? { ...record, reviewDate: record.reviewDate ?? "" } : emptyFollowup);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [courseId, student.userKey, loadAttempt]);

  function updateField(event) {
    const { name, value } = event.target;
    setFollowup((previous) => ({ ...previous, [name]: value }));
    setSaved(false);
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const { followup: record } = await saveStudentSupportFollowup(courseId, student.userKey, {
        ...followup,
        reviewDate: followup.reviewDate || null,
      });
      setFollowup({ ...record, reviewDate: record.reviewDate ?? "" });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className="student-support-dialog" aria-labelledby="student-support-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}>
      <h3 id="student-support-title">Theo dõi hỗ trợ</h3>
      <p>{student.fullName} · {student.riskScore} điểm rủi ro</p>
      {student.riskReasons?.length > 0 && (
        <ul>
          {student.riskReasons.map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
      )}
      {loading && <p role="status">Đang tải hồ sơ hỗ trợ…</p>}
      {error && <p role="alert" className="student-support-error">{error}</p>}
      {followup && (
        <form id="student-support-form" onSubmit={save}>
          <fieldset disabled={saving}>
            <label>
              Trạng thái
              <select name="status" value={followup.status} onChange={updateField}>
                <option value="pending">Chưa liên hệ</option>
                <option value="in_progress">Đang hỗ trợ</option>
                <option value="closed">Đã kết thúc</option>
              </select>
            </label>
            <label>
              Ghi chú hỗ trợ
              <textarea name="note" rows={4} maxLength={2000} value={followup.note} onChange={updateField} />
            </label>
            <label>
              Ngày xem lại
              <input type="date" name="reviewDate" min="1000-01-01" max="9999-12-31"
                value={followup.reviewDate} onChange={updateField} />
            </label>
          </fieldset>
        </form>
      )}
      {saved && <p role="status">Đã lưu hồ sơ hỗ trợ.</p>}
      <div className="student-support-actions">
        <button type="button" onClick={onClose} disabled={saving}>Đóng</button>
        {!loading && !followup && (
          <button type="button" onClick={() => {
            setLoading(true);
            setError("");
            setLoadAttempt((attempt) => attempt + 1);
          }}>Tải lại</button>
        )}
        {followup && (
          <button type="submit" form="student-support-form" disabled={saving}>
            {saving ? "Đang lưu…" : "Lưu theo dõi"}
          </button>
        )}
      </div>
    </dialog>
  );
}
