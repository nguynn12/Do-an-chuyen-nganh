import { useEffect, useRef, useState } from "react";
import { useAIKey } from "../context/useAIKey";
import { verifyAiKey } from "../services/aiApiClient";

export default function AIKeyModal() {
  const { apiKey, isModalOpen, setIsModalOpen, saveKey, clearKey } = useAIKey();
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const requestRef = useRef(null);

  useEffect(() => {
    if (!isModalOpen) return;
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog.showModal();
    inputRef.current.focus();
    return () => {
      requestRef.current?.abort();
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [isModalOpen]);

  return (
    <dialog
      ref={dialogRef}
      className="student-key-dialog"
      aria-labelledby="student-key-title"
      onCancel={(event) => { event.preventDefault(); setIsModalOpen(false); }}
    >
      {isModalOpen && (
        <KeyForm inputRef={inputRef} requestRef={requestRef} apiKey={apiKey} onSave={saveKey}
          onClear={clearKey} onClose={() => setIsModalOpen(false)} />
      )}
    </dialog>
  );
}

function KeyForm({ inputRef, requestRef, apiKey, onSave, onClear, onClose }) {
  const [value, setValue] = useState(apiKey);
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState(null);

  async function submit(event) {
    event.preventDefault();
    const key = value.trim();
    if (pending || !key) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setPending(true);
    setMessage(null);
    try {
      await verifyAiKey(key, controller.signal);
      if (!controller.signal.aborted) {
        onSave(key);
        onClose();
      }
    } catch (error) {
      if (!controller.signal.aborted) setMessage({ error: true, text: error.message });
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <h2 id="student-key-title">Thiết lập Gemini</h2>
      <p>Khóa được lưu trong phiên trình duyệt và xóa khi đăng xuất.</p>
      <label htmlFor="student-key-field">Khóa API Gemini</label>
      <div className="student-key-field">
        <input ref={inputRef} id="student-key-field" type={visible ? "text" : "password"}
          autoComplete="off" spellCheck="false" value={value} required disabled={pending}
          onChange={(event) => { setValue(event.target.value); setMessage(null); }} />
        <button type="button" className="dlu-retry-btn" aria-pressed={visible}
          onClick={() => setVisible(!visible)}>{visible ? "Ẩn khóa" : "Hiện khóa"}</button>
      </div>
      {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
      <div className="student-key-actions">
        {apiKey && <button type="button" className="dlu-retry-btn" disabled={pending} onClick={() => {
          onClear();
          setValue("");
          setVisible(false);
          setMessage({ text: "Đã xóa khóa khỏi phiên." });
        }}>Xóa khóa</button>}
        <button type="button" className="dlu-retry-btn" onClick={onClose}>Đóng</button>
        <button type="submit" className="dlu-retry-btn" disabled={pending || !value.trim()}>
          {pending ? "Đang xác thực…" : "Kiểm tra và lưu"}
        </button>
      </div>
    </form>
  );
}
