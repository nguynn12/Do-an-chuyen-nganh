import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { StudentLoadState } from "./DataLoadError";
import { studentPowerBiVerified } from "../services/powerbiConfig";
import "../styles/PowerBIEmbed.css";

export default function PowerBIEmbed({ reportUrl, title = "Báo cáo Power BI", height = "720px", inline = false }) {
  if (!studentPowerBiVerified) {
    return (
      <StudentLoadState state="empty" title="Báo cáo chưa khả dụng">
        Quyền xem Power BI của Sinh viên đang chờ xác nhận.
      </StudentLoadState>
    );
  }

  if (!reportUrl) {
    return (
      <StudentLoadState state="empty" title="Chưa có liên kết báo cáo">
        Hãy tải lại trang để kiểm tra thông tin sinh viên.
      </StudentLoadState>
    );
  }

  if (inline) {
    return (
      <section className="pbi-embed-container">
        <iframe
          className="pbi-embed-iframe"
          title={title}
          src={reportUrl}
          style={{ height }}
          referrerPolicy="no-referrer"
          allowFullScreen
        />
      </section>
    );
  }

  return <PowerBIReport key={reportUrl} reportUrl={reportUrl} title={title} height={height} />;
}

function PowerBIReport({ reportUrl, title, height }) {
  const [showPreview, setShowPreview] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (!showPreview) return;
    const timer = setTimeout(() => setShowHelp(true), 20000);
    return () => clearTimeout(timer);
  }, [showPreview]);

  function togglePreview() {
    setShowHelp(false);
    setShowPreview(!showPreview);
  }

  return (
    <section className="pbi-embed-container">
      <div className="pbi-embed-header">
        <h3 className="pbi-embed-title">{title}</h3>
        <p>Dùng tài khoản Microsoft được cấp quyền cho sinh viên đang đăng nhập LMS.</p>
        <div className="pbi-embed-actions">
          <a className="btn-dlu-primary" href={reportUrl} referrerPolicy="no-referrer">
            Mở trong Power BI <ExternalLink size={15} aria-hidden="true" />
          </a>
          <button
            type="button"
            className="btn-dlu-secondary"
            aria-expanded={showPreview}
            onClick={togglePreview}
          >
            {showPreview ? "Đóng xem trước" : "Xem trong LMS"}
          </button>
        </div>
        {showHelp && (
          <p role="status">
            Nếu khung vẫn yêu cầu đăng nhập hoặc biểu đồ tiếp tục tải, chọn Mở trong Power BI.
          </p>
        )}
      </div>
      {showPreview && (
        <iframe
          className="pbi-embed-iframe"
          title={title}
          src={reportUrl}
          style={{ height }}
          referrerPolicy="no-referrer"
          allowFullScreen
        />
      )}
    </section>
  );
}
