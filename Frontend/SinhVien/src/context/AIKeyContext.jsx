import { useState } from "react";
import { AIKeyContext } from "./useAIKey";

const STORAGE_KEY = "user_gemini_key";

export function AIKeyProvider({ children }) {
  const [apiKey, setApiKey] = useState(() => {
    try { return sessionStorage.getItem(STORAGE_KEY)?.trim() ?? ""; }
    catch { return ""; }
  });
  const [isModalOpen, setIsModalOpen] = useState(false);

  const saveKey = (key) => {
    const trimmed = (key || "").trim();
    setApiKey(trimmed);
    try {
      if (trimmed) {
        sessionStorage.setItem(STORAGE_KEY, trimmed);
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {
      console.warn("Không thể lưu vào sessionStorage:", e);
    }
  };

  const clearKey = () => {
    setApiKey("");
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.warn("Không thể xóa khỏi sessionStorage:", e);
    }
  };

  const isConfigured = Boolean(apiKey && apiKey.trim().length >= 10);

  return (
    <AIKeyContext.Provider
      value={{
        apiKey,
        isConfigured,
        isModalOpen,
        setIsModalOpen,
        saveKey,
        clearKey,
      }}
    >
      {children}
    </AIKeyContext.Provider>
  );
}
