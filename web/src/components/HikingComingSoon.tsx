import React from "react";
import { ArrowRight, Compass, MapPin, Mountain, Plus, Route, Sparkles, Trees } from "lucide-react";
import type { CommunityEvent } from "../types/community";
import { QUICK_SESSION_TEMPLATES, type SessionTemplatePreset } from "./DashboardHome";

interface HikingComingSoonProps {
  hikingSessions: CommunityEvent[];
  onOpenCreateSession: (template?: SessionTemplatePreset) => void;
  onSelectSession: (ev: CommunityEvent) => void;
  onNavigateTrailRaces: () => void;
}

export const HikingComingSoon: React.FC<HikingComingSoonProps> = ({
  hikingSessions,
  onOpenCreateSession,
  onSelectSession,
  onNavigateTrailRaces,
}) => {
  const hikingTemplate = QUICK_SESSION_TEMPLATES.find((t) => t.activity_type === "hiking");

  return (
    <div className="mx-auto max-w-[960px] px-5 py-12 space-y-10">
      {/* Clean Luma Coming Soon Hero Card */}
      <div className="relative overflow-hidden rounded-[22px] border border-black/[0.07] bg-white p-7 sm:p-10 shadow-[0_6px_28px_rgba(19,21,23,0.05)]">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200/80">
          <Sparkles className="h-3.5 w-3.5 text-amber-600" />
          <span>추후 오픈 예정 · ROADMAP</span>
        </div>

        <h1 className="mt-4 text-[30px] font-extrabold tracking-[-0.03em] text-[#131517] sm:text-[36px]">
          대한민국 하이킹 · 트래킹 허브
        </h1>
        <p className="mt-2.5 max-w-[560px] text-[14.5px] leading-relaxed text-[#6b707a]">
          전국 100대 명산, 둘레길, 백패킹·트래킹 코스의 <strong>GPX 고도표 · 들머리 주차/대중교통 · 난이도</strong>를
          한눈에 탐색할 수 있는 전용 허브를 준비 중입니다. 그전에도 지금 바로{" "}
          <strong>하이킹·트래킹 세션</strong>을 열어 함께 산에 오를 수 있어요!
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenCreateSession(hikingTemplate)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#131517] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-black"
          >
            <Plus className="h-4 w-4" />
            <span>지금 하이킹 세션 만들기</span>
          </button>
          <button
            type="button"
            onClick={onNavigateTrailRaces}
            className="inline-flex items-center gap-1 rounded-full bg-[#eceef1] px-4 py-2.5 text-xs font-bold text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
          >
            <span>트레일러닝 대회 먼저 보기</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Planned Features Grid */}
        <div className="mt-8 grid grid-cols-1 gap-3 border-t border-black/[0.06] pt-6 sm:grid-cols-3">
          <div className="rounded-[14px] bg-[#f7f8f9] p-4">
            <Mountain className="h-5 w-5 text-amber-700" />
            <div className="mt-2.5 text-[13.5px] font-bold text-[#131517]">
              전국 100대 명산 · 둘레길 DB
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#7d828c]">
              산림청·국립공원 코스 기준으로 거리, 누적 상승고도, 예상 소요시간을 정리합니다.
            </p>
          </div>
          <div className="rounded-[14px] bg-[#f7f8f9] p-4">
            <Route className="h-5 w-5 text-emerald-700" />
            <div className="mt-2.5 text-[13.5px] font-bold text-[#131517]">
              경사도 고도표 & GPX 지도
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#7d828c]">
              트레일러닝 대회와 동일한 인터랙티브 지도·경사도 고도표로 난이도를 미리 파악합니다.
            </p>
          </div>
          <div className="rounded-[14px] bg-[#f7f8f9] p-4">
            <MapPin className="h-5 w-5 text-blue-600" />
            <div className="mt-2.5 text-[13.5px] font-bold text-[#131517]">
              들머리 · 주차 · 날씨 통합 안내
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#7d828c]">
              탐방지원센터·주차장 길찾기와 함께 갈 수 있는 하이킹 세션을 한 화면에서 연결합니다.
            </p>
          </div>
        </div>
      </div>

      {/* Live Hiking / Trekking Sessions Preview */}
      {hikingSessions.length > 0 && (
        <div>
          <div className="mb-3 flex items-center gap-2">
            <Compass className="h-4.5 w-4.5 text-amber-700" />
            <h2 className="text-[18px] font-bold text-[#131517]">
              지금 열려 있는 하이킹 · 트래킹 세션 ({hikingSessions.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {hikingSessions.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onSelectSession(ev)}
                className="flex items-center justify-between gap-3 rounded-[14px] border border-black/[0.07] bg-white p-4 text-left transition hover:border-black/20 hover:shadow-sm"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-amber-700">
                    {ev.activity_type === "hiking" ? "하이킹" : "트래킹"} · {ev.region}
                  </div>
                  <div className="mt-0.5 truncate text-[15px] font-bold text-[#131517]">
                    {ev.title}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-[#7d828c]">{ev.venue}</div>
                </div>
                <Trees className="h-5 w-5 shrink-0 text-[#9aa0a8]" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
