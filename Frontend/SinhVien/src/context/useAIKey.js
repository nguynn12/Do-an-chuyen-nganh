import { createContext, useContext } from "react";

export const AIKeyContext = createContext(null);

export function useAIKey() {
  const context = useContext(AIKeyContext);
  if (!context) {
    throw new Error("useAIKey phải được sử dụng bên trong <AIKeyProvider>");
  }
  return context;
}
