import React from 'react';

export function StudentLoadState({ state = "loading", title, children, onRetry }) {
  const isError = state === "error";
  return (
    <section className="student-load-state" data-state={state} role={isError ? "alert" : "status"}>
      {state === "loading" && <div className="student-skeleton" aria-hidden="true" />}
      <h2>{title || (isError ? "Chưa tải được dữ liệu" : "Đang tải dữ liệu")}</h2>
      {children && <div className="student-load-content">{children}</div>}
      {onRetry && <button type="button" className="dlu-retry-btn" onClick={onRetry}>Thử lại</button>}
    </section>
  );
}

export default function DataLoadError({ message, onRetry }) {
  return (
    <main className="page-full">
      <StudentLoadState state="error" onRetry={onRetry}>{message}</StudentLoadState>
    </main>
  );
}
