import React, { useState } from "react";
import { Check, Copy, ExternalLink, KeyRound, PlusCircle, X } from "lucide-react";
import type { RaceEdition } from "../types/race";

interface ReportModalProps {
  open: boolean;
  targetRace: RaceEdition | null;
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({ open, targetRace, onClose }) => {
  const [name, setName] = useState(targetRace?.name ?? "");
  const [url, setUrl] = useState(targetRace?.official_url ?? "");
  const [note, setNote] = useState("");
  const [reportType, setReportType] = useState<"new" | "soldout" | "fix">(
    targetRace ? "soldout" : "new"
  );
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const payload = JSON.stringify(
    {
      type: reportType,
      race_id: targetRace?.id ?? null,
      name: name || targetRace?.name || "",
      official_url: url,
      note,
      submitted_at: new Date().toISOString(),
    },
    null,
    2
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              {targetRace ? "대회 정보 수정 · 마감 제보" : "신규 대회 1분 제보"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-slate-500">
          인스타그램·카페 전용 소규모 대회나 조기 마감 소식을 제보해 주시면 다음 자동 동기화
          파이프라인에 즉시 반영됩니다.
        </p>

        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "new", label: "신규 대회 등록" },
                { id: "soldout", label: "조기 마감 신고" },
                { id: "fix", label: "일정·코스 수정" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setReportType(opt.id)}
                className={`rounded-lg border py-1.5 text-xs font-bold transition ${
                  reportType === opt.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">대회명</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 2027 북한산 트레일러닝"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              공식 홈페이지 / 접수 링크 / 인스타그램 URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              상세 메모 (접수 오픈일, 마감 여부, GPX 링크 등)
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="예: 오늘 오전 10시 10K 부문 조기 마감됨"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium focus:border-slate-400 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-extrabold text-white transition hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span>제보 JSON이 복사되었습니다! (GitHub Issue에 붙여넣기)</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>제보 데이터 복사하기</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

interface NaverGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const NaverGuideModal: React.FC<NaverGuideModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              네이버 지도 API (신규 Maps) 1분 연동 가이드
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ol className="space-y-2.5 text-xs leading-relaxed text-slate-700">
          <li>
            <strong className="text-slate-900">1. 신규 단독 Maps 신청:</strong> 네이버 클라우드
            플랫폼 콘솔 → <code className="rounded bg-slate-100 px-1">Services &gt; Application Services &gt; Maps</code>에서
            Application 등록 (기존 AI NAVER API가 아닌 신규 Maps 상품)
          </li>
          <li>
            <strong className="text-slate-900">2. 서비스 체크:</strong>{" "}
            <code className="rounded bg-slate-100 px-1">Web Dynamic Map</code> 선택, Web 서비스
            URL에는 포트 번호 없이 <code className="rounded bg-slate-100 px-1">http://localhost</code>{" "}
            및 <code className="rounded bg-slate-100 px-1">http://127.0.0.1</code> 등록
          </li>
          <li>
            <strong className="text-slate-900">3. 환경변수 입력:</strong>{" "}
            <code className="rounded bg-slate-100 px-1">web/.env</code> 파일에 아래 한 줄 추가 후
            재시작하면 <code className="rounded bg-slate-100 px-1">ncpKeyId</code>로 네이버 지도와
            지형도(TERRAIN)가 즉시 활성화됩니다.
          </li>
        </ol>

        <pre className="mt-3 rounded-xl bg-slate-900 p-3 text-xs font-mono text-emerald-300 overflow-x-auto">
          VITE_NAVER_MAP_CLIENT_ID=여기에_발급받은_Client_ID
        </pre>

        <div className="mt-4 flex items-center justify-between">
          <a
            href="https://www.ncloud.com/product/applicationService/maps"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline"
          >
            <span>네이버 클라우드 Maps 콘솔 열기</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
};
