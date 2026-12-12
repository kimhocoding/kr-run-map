import React, { useEffect, useState } from "react";
import { Download, Instagram, Loader2, X } from "lucide-react";
import type { OutdoorLog } from "../../types/social";
import { renderOutdoorShareCard, type ShareCardFormat } from "../../utils/shareCardCanvas";

interface ShareCardModalProps {
  log: OutdoorLog | null;
  onClose: () => void;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({ log, onClose }) => {
  const [format, setFormat] = useState<ShareCardFormat>("square");
  const [photoIdx, setPhotoIdx] = useState(0);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    setPhotoIdx(0);
  }, [log?.id]);

  useEffect(() => {
    if (!log) return;
    let active = true;
    setRendering(true);
    renderOutdoorShareCard(log, format, photoIdx)
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .finally(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
    };
  }, [log, format, photoIdx]);

  if (!log) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `backtoraw-${log.activity_date}-${format}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="fixed inset-0 z-[1050] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
      <div className="relative flex max-h-[92dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-[22px] border border-black/[0.08] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Instagram className="h-4.5 w-4.5 text-[#131517]" />
            <span className="text-[14.5px] font-bold text-[#131517]">기록 카드 PNG 저장</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-[#7d828c] hover:bg-[#f0f1f4] hover:text-[#131517]"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Format Switch */}
          <div className="grid grid-cols-2 gap-1 rounded-[11px] bg-[#f2f4f7] p-1">
            <button
              type="button"
              onClick={() => setFormat("square")}
              className={`rounded-[8px] py-1.5 text-xs font-bold transition ${
                format === "square"
                  ? "bg-white text-[#131517] shadow-xs"
                  : "text-[#6b707a] hover:text-[#131517]"
              }`}
            >
              1:1 피드용 (1080×1080)
            </button>
            <button
              type="button"
              onClick={() => setFormat("story")}
              className={`rounded-[8px] py-1.5 text-xs font-bold transition ${
                format === "story"
                  ? "bg-white text-[#131517] shadow-xs"
                  : "text-[#6b707a] hover:text-[#131517]"
              }`}
            >
              9:16 스토리용 (1080×1920)
            </button>
          </div>

          {/* Photo picker when log has multiple photos */}
          {log.photos.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#6b707a]">배경 사진</span>
              <div className="flex gap-1.5">
                {log.photos.map((p, idx) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPhotoIdx(idx)}
                    className={`h-10 w-10 overflow-hidden rounded-[8px] border-2 transition ${
                      idx === photoIdx ? "border-[#131517]" : "border-transparent opacity-65 hover:opacity-100"
                    }`}
                  >
                    <img src={p} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Rendered Preview */}
          <div className="flex items-center justify-center rounded-[14px] bg-[#f2f4f7] p-3">
            {rendering || !dataUrl ? (
              <div className="flex h-[280px] items-center justify-center gap-2 text-xs font-semibold text-[#6b707a]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>고해상도 카드 렌더링 중...</span>
              </div>
            ) : (
              <img
                src={dataUrl}
                alt="아웃도어 공유 카드 미리보기"
                className={`rounded-[12px] shadow-md ${
                  format === "story" ? "max-h-[420px] w-auto" : "w-full max-w-[340px]"
                }`}
              />
            )}
          </div>

          <button
            type="button"
            disabled={!dataUrl || rendering}
            onClick={handleDownload}
            className="flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#131517] py-3 text-sm font-bold text-white transition hover:bg-black disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>고해상도 PNG 다운로드</span>
          </button>
        </div>
      </div>
    </div>
  );
};
