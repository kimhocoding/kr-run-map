import React, { useState } from "react";
import {
  Calendar,
  Globe,
  Instagram,
  Lock,
  MapPin,
  Medal,
  Mountain,
  Trash2,
  TrendingUp,
  User,
  Users,
  X,
} from "lucide-react";
import { ACTIVITY_META, type UserProfile } from "../../types/community";
import { ENTRY_KIND_META, type OutdoorLog } from "../../types/social";
import { HIKING_TRAILS } from "../../data/hikingTrails";
import { EventPoster } from "../community/EventPoster";

interface LogDetailSheetProps {
  log: OutdoorLog;
  currentUser: UserProfile | null;
  onClose: () => void;
  onSelectUser: (userId: string) => void;
  onToggleVisibility: (log: OutdoorLog) => Promise<void>;
  onDeleteLog: (log: OutdoorLog) => Promise<void>;
  onOpenShareCard: (log: OutdoorLog) => void;
  onOpenLinkedTrail?: (trailId: string) => void;
  onOpenLinkedEvent?: (eventId: string) => void;
}

export const LogDetailSheet: React.FC<LogDetailSheetProps> = ({
  log,
  currentUser,
  onClose,
  onSelectUser,
  onToggleVisibility,
  onDeleteLog,
  onOpenShareCard,
  onOpenLinkedTrail,
  onOpenLinkedEvent,
}) => {
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  const actMeta = ACTIVITY_META[log.activity_type];
  const kindMeta = ENTRY_KIND_META[log.entry_kind];
  const isOwner = Boolean(currentUser && currentUser.id === log.user_id);
  const linkedTrail = log.linked_trail_id
    ? HIKING_TRAILS.find((t) => t.id === log.linked_trail_id)
    : null;

  return (
    <div className="flex h-full flex-col bg-[#f7f8f9] text-[#131517]">
      {/* Clean Top Toolbar */}
      <div className="flex shrink-0 items-center justify-between border-b border-black/[0.07] bg-white px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] text-[#5f6570] transition hover:bg-[#eceef1] hover:text-[#131517]"
          aria-label="닫기"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenShareCard(log)}
            className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-[#131517] px-2.5 text-xs font-bold text-white transition hover:bg-black"
          >
            <Instagram className="h-3.5 w-3.5" />
            <span>카드 저장</span>
          </button>

          {isOwner && (
            <>
              <button
                type="button"
                onClick={() => onToggleVisibility(log)}
                title={log.visibility === "public" ? "나만 보기로 전환" : "전체 공개로 전환"}
                className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-[#eceef1] px-2.5 text-xs font-semibold text-[#3c4149] hover:bg-[#e2e5ea]"
              >
                {log.visibility === "public" ? (
                  <>
                    <Globe className="h-3 w-3" />
                    <span>공개</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    <span>비공개</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("이 아웃도어 기록을 삭제할까요?")) {
                    onDeleteLog(log);
                  }
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] bg-rose-50 text-rose-600 hover:bg-rose-100"
                aria-label="기록 삭제"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Scrollable Record Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        {/* Author Chip */}
        <button
          type="button"
          onClick={() => onSelectUser(log.user_id)}
          className="group flex items-center gap-2.5 text-left"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e6eaf0] text-xs font-bold text-[#3c4149] ring-1 ring-black/[0.08]">
            {log.user?.avatar_url ? (
              <img
                src={log.user.avatar_url}
                alt={log.user.display_name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-[#131517] group-hover:underline">
              {log.user?.display_name || "러너"}
            </div>
            <div className="text-[11.5px] text-[#7d828c]">아웃도어 지도 보기</div>
          </div>
        </button>

        {/* Photos or Clean Poster */}
        {log.photos.length > 0 ? (
          <div className="space-y-2">
            <div className="relative flex max-h-[480px] min-h-[240px] w-full items-center justify-center overflow-hidden rounded-[16px] border border-black/[0.07] bg-[#181a1f]">
              <img
                src={log.photos[activePhotoIdx] || log.photos[0]}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl saturate-125"
              />
              <img
                src={log.photos[activePhotoIdx] || log.photos[0]}
                alt={log.title}
                className="relative z-[1] max-h-[480px] w-full object-contain"
              />
            </div>
            {log.photos.length > 1 && (
              <div className="flex gap-2">
                {log.photos.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`h-14 w-14 overflow-hidden rounded-[10px] border-2 transition ${
                      idx === activePhotoIdx
                        ? "border-[#131517]"
                        : "border-transparent opacity-65 hover:opacity-100"
                    }`}
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-[240px]">
            <EventPoster
              activityType={log.activity_type}
              coverTheme={log.cover_theme}
              footerLabel={log.activity_date.replaceAll("-", ".")}
              distanceKm={log.distance_km}
              region={log.place_name || log.region}
              size="studio"
            />
          </div>
        )}

        {/* Badges + Title + Date/Place */}
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-[6px] px-2 py-0.5 text-[11px] font-bold ${kindMeta.badgeBg} ${kindMeta.badgeText}`}
            >
              {kindMeta.label}
            </span>
            <span
              className={`rounded-[6px] px-2 py-0.5 text-[11px] font-bold ${actMeta.badgeBg} ${actMeta.badgeText}`}
            >
              {actMeta.label}
            </span>
            {log.visibility === "private" && (
              <span className="inline-flex items-center gap-0.5 rounded-[6px] bg-[#eceef1] px-2 py-0.5 text-[11px] font-semibold text-[#5f6570]">
                <Lock className="h-3 w-3" /> 나만 보기
              </span>
            )}
          </div>

          <h2 className="text-[20px] font-bold leading-snug tracking-[-0.02em] text-[#131517]">
            {log.title}
          </h2>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#6b707a] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-[#8a9099]" />
              {log.activity_date.replaceAll("-", ".")}
            </span>
            {(log.region || log.place_name) && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#8a9099]" />
                {[log.region, log.city, log.place_name].filter(Boolean).join(" · ")}
              </span>
            )}
          </div>
        </div>

        {/* Metrics Strip */}
        {(log.distance_km || log.elevation_gain_m || log.finish_time_text || log.pace_text) && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 tabular-nums">
            {log.distance_km != null && (
              <div className="rounded-[12px] border border-black/[0.06] bg-white p-3">
                <div className="text-[10.5px] font-semibold text-[#7d828c]">거리</div>
                <div className="mt-0.5 text-[16px] font-extrabold text-[#131517]">
                  {log.distance_km} km
                </div>
              </div>
            )}
            {log.finish_time_text && (
              <div className="rounded-[12px] border border-black/[0.06] bg-white p-3">
                <div className="text-[10.5px] font-semibold text-[#7d828c]">완주 · 시간</div>
                <div className="mt-0.5 text-[16px] font-extrabold text-[#1d63dc]">
                  {log.finish_time_text}
                </div>
              </div>
            )}
            {log.elevation_gain_m != null && log.elevation_gain_m > 0 && (
              <div className="rounded-[12px] border border-black/[0.06] bg-white p-3">
                <div className="text-[10.5px] font-semibold text-[#7d828c]">상승고도</div>
                <div className="mt-0.5 inline-flex items-center gap-0.5 text-[16px] font-extrabold text-[#0d7a48]">
                  <TrendingUp className="h-3.5 w-3.5" />
                  D+{log.elevation_gain_m.toLocaleString()}m
                </div>
              </div>
            )}
            {log.pace_text && (
              <div className="rounded-[12px] border border-black/[0.06] bg-white p-3">
                <div className="text-[10.5px] font-semibold text-[#7d828c]">페이스 · 강도</div>
                <div className="mt-0.5 truncate text-[14px] font-bold text-[#131517]">
                  {log.pace_text}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Linked Race / Mountain / Session */}
        {(log.linked_race_name || linkedTrail || log.linked_event_id) && (
          <div className="flex flex-wrap gap-2">
            {log.linked_race_name && (
              <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#1d63dc]/20 bg-[#e8f1fd]/60 px-3 py-1.5 text-xs font-bold text-[#1d63dc]">
                <Medal className="h-3.5 w-3.5" />
                <span>완주 대회 · {log.linked_race_name}</span>
              </span>
            )}
            {linkedTrail && (
              <button
                type="button"
                onClick={() => onOpenLinkedTrail?.(linkedTrail.id)}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-amber-500/25 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                <Mountain className="h-3.5 w-3.5" />
                <span>100대 명산 · {linkedTrail.name} →</span>
              </button>
            )}
            {log.linked_event_id && onOpenLinkedEvent && (
              <button
                type="button"
                onClick={() => onOpenLinkedEvent(log.linked_event_id!)}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-indigo-500/25 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                <Users className="h-3.5 w-3.5" />
                <span>연결된 세션 보기 →</span>
              </button>
            )}
          </div>
        )}

        {/* Memo */}
        {log.memo && (
          <div className="rounded-[14px] border border-black/[0.06] bg-white p-4 text-[13.5px] leading-[1.7] whitespace-pre-wrap text-[#2c3138]">
            {log.memo}
          </div>
        )}
      </div>
    </div>
  );
};
