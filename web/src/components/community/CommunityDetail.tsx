import React, { useState } from "react";
import {
  Award,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Gauge,
  MapPin,
  MessageCircle,
  Navigation,
  Plus,
  Share2,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserMinus,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import {
  ACTIVITY_META,
  type CommunityEvent,
  type UserProfile,
} from "../../types/community";
import type { LogPresetInput, OutdoorLog } from "../../types/social";
import {
  cancelCommunityEvent,
  cancelUserRsvp,
  downloadMeetupIcs,
  hostUpdateRsvp,
  rsvpToEvent,
} from "../../services/communityService";
import { EventPoster } from "./EventPoster";

interface CommunityDetailProps {
  event: CommunityEvent;
  user: UserProfile | null;
  allEvents?: CommunityEvent[];
  allLogs?: OutdoorLog[];
  onRequireLogin: (reason: string) => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
  onSelectUser?: (userId: string) => void;
  onSelectLog?: (log: OutdoorLog) => void;
  onOpenCreateLog?: (preset: LogPresetInput) => void;
}

function formatKoDateTime(iso: string, endIso?: string | null): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const wk = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
  const pad = (n: number) => String(n).padStart(2, "0");
  const base = `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${wk}) ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
  if (!endIso) return base;
  const e = new Date(endIso);
  if (Number.isNaN(e.getTime())) return base;
  return `${base} ~ ${pad(e.getHours())}:${pad(e.getMinutes())}`;
}

function getInitials(name: string): string {
  const clean = name.trim();
  return clean ? clean.slice(0, 2) : "러너";
}

export const CommunityDetail: React.FC<CommunityDetailProps> = ({
  event,
  user,
  allEvents = [],
  allLogs = [],
  onRequireLogin,
  onRefresh,
  onClose,
  onSelectUser,
  onSelectLog,
  onOpenCreateLog,
}) => {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const meta = ACTIVITY_META[event.activity_type];
  const confirmed = event.rsvps.filter((r) => r.status === "confirmed");
  const pending = event.rsvps.filter((r) => r.status === "pending");
  const waitlist = event.rsvps.filter((r) => r.status === "waitlist");
  const myRsvp = user ? event.rsvps.find((r) => r.user_id === user.id) : null;
  const isHost = Boolean(user && user.id === event.host_id);
  const isFull = confirmed.length >= event.capacity;
  const spotsLeft = Math.max(0, event.capacity - confirmed.length);
  const fillRatio = Math.min(100, Math.round((confirmed.length / Math.max(1, event.capacity)) * 100));

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin("모임에 참가 신청하려면 먼저 Google 또는 이메일로 로그인해 주세요.");
      return;
    }
    setBusy(true);
    try {
      const resultStatus = await rsvpToEvent(event, user, note);
      await onRefresh();
      setNote("");
      if (resultStatus === "pending") {
        showNotice("참가 승인 요청을 보냈습니다! 호스트 승인 후 확정됩니다.");
      } else if (resultStatus === "waitlist") {
        showNotice("정원이 마감되어 대기자 명단에 등록되었습니다.");
      } else {
        showNotice("참가 신청이 확정되었습니다! 캘린더에 일정을 추가해 보세요.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCancelMyRsvp = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await cancelUserRsvp(event.id, user);
      await onRefresh();
      showNotice("참가 신청이 취소되었습니다.");
    } finally {
      setBusy(false);
    }
  };

  const handleHostDecision = async (rsvpId: string, status: "confirmed" | "cancelled") => {
    setBusy(true);
    try {
      await hostUpdateRsvp(event.id, rsvpId, { status });
      await onRefresh();
      showNotice(status === "confirmed" ? "참가를 승인했습니다." : "신청을 거절했습니다.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCheckIn = async (rsvpId: string, nextVal: boolean) => {
    setBusy(true);
    try {
      await hostUpdateRsvp(event.id, rsvpId, { checked_in: nextVal });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleCancelEvent = async () => {
    if (!user || !isHost) return;
    if (!window.confirm("정말 이 모임을 취소하시겠습니까?")) return;
    setBusy(true);
    try {
      await cancelCommunityEvent(event.id, user);
      await onRefresh();
      showNotice("모임이 취소 처리되었습니다.");
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("race");
    url.searchParams.set("meetup", event.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const naverSearchUrl = `https://map.naver.com/p/search/${encodeURIComponent(
    `${event.region} ${event.city} ${event.venue}`
  )}`;

  const canSeeOpenChat =
    Boolean(event.open_chat_url) && (isHost || myRsvp?.status === "confirmed");

  return (
    <div className="flex h-full flex-col bg-[#f7f8f9] text-[#131517]">
      {/* Top Bar */}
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
            onClick={() => downloadMeetupIcs(event)}
            className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-[#eceef1] px-2.5 text-xs font-semibold text-[#3c4149] hover:bg-[#e2e5ea]"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>캘린더 추가</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-[#eceef1] px-2.5 text-xs font-semibold text-[#3c4149] hover:bg-[#e2e5ea]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#0d7a48]" />
                <span>링크 복사됨</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>공유</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Scrollable Sheet Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        {toast && (
          <div className="flex items-center gap-2 rounded-[11px] border border-[#0d7a48]/25 bg-[#e4f5ec] px-3.5 py-2.5 text-xs font-bold text-[#0b5e38]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* 1. Header */}
        <div className="flex items-start gap-4">
          <EventPoster
            activityType={event.activity_type}
            coverTheme={event.cover_theme}
            coverImageUrl={event.cover_image_url}
            startAt={event.start_at}
            distanceKm={event.distance_km}
            region={event.region}
            size="lg"
            cancelled={event.status === "cancelled"}
          />

          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-[6px] px-2 py-0.5 text-[11px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
              >
                {meta.label}
              </span>
              {event.status === "cancelled" ? (
                <span className="rounded-[6px] bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                  모임 취소됨
                </span>
              ) : isFull ? (
                <span className="rounded-[6px] bg-[#eceef1] px-2 py-0.5 text-[11px] font-bold text-[#5f6570]">
                  정원 마감 (대기 가능)
                </span>
              ) : (
                <span className="rounded-[6px] bg-[#e4f5ec] px-2 py-0.5 text-[11px] font-bold text-[#0d7a48]">
                  모집 중 · {spotsLeft}자리 남음
                </span>
              )}
              {event.require_approval && (
                <span className="inline-flex items-center gap-0.5 rounded-[6px] bg-[#eef2f7] px-2 py-0.5 text-[11px] font-semibold text-[#1f3b5c]">
                  <ShieldCheck className="h-3 w-3" />
                  승인제
                </span>
              )}
            </div>

            <h2 className="text-[20px] font-bold leading-snug tracking-[-0.02em] text-[#131517]">
              {event.title}
            </h2>
            <p className="mt-1 text-xs font-medium text-[#6b707a]">
              호스트 ·{" "}
              <button
                type="button"
                onClick={() => onSelectUser?.(event.host_id)}
                className="font-bold text-[#131517] hover:underline"
              >
                {event.host?.display_name || "러너"}
              </button>
            </p>
          </div>
        </div>

        {/* 1b. Host Trust Profile Card (Session Experience + Recent Outdoor Logs) */}
        {(() => {
          const hostLogs = allLogs.filter(
            (l) => l.user_id === event.host_id && l.visibility === "public"
          );
          const hostEvents = allEvents.filter(
            (e) => e.host_id === event.host_id && e.status !== "cancelled"
          );
          const hostParticipants = hostEvents.reduce(
            (sum, e) => sum + e.rsvps.filter((r) => r.status === "confirmed").length,
            0
          );
          const hostRaceCount = hostLogs.filter((l) => l.entry_kind === "race").length;
          const hostMountainCount = new Set(
            hostLogs.map((l) => l.linked_trail_id).filter(Boolean)
          ).size;

          return (
            <button
              type="button"
              onClick={() => onSelectUser?.(event.host_id)}
              className="group w-full rounded-[14px] border border-black/[0.07] bg-white p-3.5 text-left transition hover:border-black/20 hover:shadow-[0_4px_16px_rgba(19,21,23,0.06)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eceef1] text-xs font-bold text-[#3c4149] ring-1 ring-black/[0.08]">
                    {event.host?.avatar_url ? (
                      <img
                        src={event.host.avatar_url}
                        alt={event.host.display_name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getInitials(event.host?.display_name || "러너")
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13.5px] font-bold text-[#131517]">
                        {event.host?.display_name || "러너"}
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#e4f5ec] px-1.5 py-0.2 text-[10px] font-bold text-[#0d7a48]">
                        <Award className="h-2.5 w-2.5" />
                        호스트
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] font-semibold text-[#6b707a] tabular-nums">
                      세션 {Math.max(1, hostEvents.length)}회 · 누적 {Math.max(confirmed.length, hostParticipants)}명
                      {hostRaceCount > 0 ? ` · 대회 ${hostRaceCount}회` : ""}
                      {hostMountainCount > 0 ? ` · 명산 ${hostMountainCount}곳` : ""}
                    </div>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-[#5f6570] group-hover:text-[#131517]">
                  프로필
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </div>

              {hostLogs.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-black/[0.05] pt-2.5">
                  {hostLogs.slice(0, 3).map((hl) => (
                    <div
                      key={hl.id}
                      className="relative h-16 overflow-hidden rounded-[8px] bg-[#f2f4f7]"
                    >
                      {hl.photos[0] ? (
                        <img src={hl.photos[0]} alt={hl.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full flex-col justify-between bg-[#1c2434] p-1.5 text-white">
                          <span className="truncate text-[8.5px] font-bold opacity-80">
                            {hl.activity_date.slice(5)}
                          </span>
                          <span className="truncate text-[10px] font-extrabold">
                            {hl.distance_km ? `${hl.distance_km}K` : hl.title}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </button>
          );
        })()}

        {/* 2. Date & Location */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-black/[0.08] bg-white">
              <Calendar className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="text-[13.5px] font-bold text-[#131517] tabular-nums">
                {formatKoDateTime(event.start_at, event.end_at)}
              </div>
              <p className="text-xs text-[#6b707a]">집결 시간 10분 전 도착을 권장합니다.</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-black/[0.08] bg-white">
              <MapPin className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-bold text-[#131517]">
                {event.region} {event.city} · {event.venue}
              </div>
              <a
                href={naverSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d63dc] hover:underline"
              >
                <Navigation className="h-3 w-3" />
                <span>네이버 지도 길찾기</span>
              </a>
            </div>
          </div>
        </div>

        {/* 3. Course & Fee Metrics */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-[11px] border border-black/[0.06] bg-white p-2.5">
            <div className="text-[10.5px] font-semibold text-[#8a9099]">거리</div>
            <div className="mt-0.5 text-sm font-bold tabular-nums text-[#131517]">
              {event.distance_km ? `${event.distance_km} km` : "자유"}
            </div>
          </div>
          <div className="rounded-[11px] border border-black/[0.06] bg-white p-2.5">
            <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#8a9099]">
              <TrendingUp className="h-3 w-3" />
              <span>획득 고도</span>
            </div>
            <div className="mt-0.5 text-sm font-bold tabular-nums text-[#131517]">
              {event.elevation_gain_m ? `D+${event.elevation_gain_m}m` : "평지/미정"}
            </div>
          </div>
          <div className="rounded-[11px] border border-black/[0.06] bg-white p-2.5">
            <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#8a9099]">
              <Wallet className="h-3 w-3" />
              <span>참가비</span>
            </div>
            <div className="mt-0.5 text-sm font-bold tabular-nums text-[#131517]">
              {event.fee_krw > 0 ? `${event.fee_krw.toLocaleString()}원` : "무료"}
            </div>
          </div>
          <div className="rounded-[11px] border border-black/[0.06] bg-white p-2.5">
            <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#8a9099]">
              <Users className="h-3 w-3" />
              <span>참여 현황</span>
            </div>
            <div className="mt-0.5 text-sm font-bold tabular-nums text-[#131517]">
              {confirmed.length} / {event.capacity}명
            </div>
          </div>
        </div>

        {event.pace_or_level && (
          <div className="flex items-center gap-2 rounded-[11px] border border-black/[0.06] bg-white px-3.5 py-2.5 text-xs">
            <Gauge className="h-4 w-4 shrink-0 text-[#6b707a]" />
            <span className="font-semibold text-[#5f6570]">페이스 · 난이도:</span>
            <span className="font-bold text-[#131517]">{event.pace_or_level}</span>
          </div>
        )}

        {/* 4. Luma Registration / RSVP Card */}
        <div className="overflow-hidden rounded-[16px] border border-black/[0.08] bg-white shadow-[0_2px_10px_rgba(19,21,23,0.04)]">
          <div className="flex items-center justify-between border-b border-black/[0.06] bg-[#fafbfc] px-4 py-2.5 text-xs font-bold text-[#3c4149]">
            <span>참가 신청 (RSVP)</span>
            <span className="tabular-nums text-[#6b707a]">
              확정 {confirmed.length} / {event.capacity}명
              {waitlist.length > 0 && ` · 대기 ${waitlist.length}명`}
            </span>
          </div>

          <div className="p-4 space-y-3">
            {/* Capacity Bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#eceef1]">
              <div
                className={`h-full rounded-full transition-all ${
                  isFull ? "bg-[#5f6570]" : "bg-[#0d7a48]"
                }`}
                style={{ width: `${fillRatio}%` }}
              />
            </div>

            {event.status === "cancelled" ? (
              <div className="rounded-[10px] bg-rose-50 px-3 py-2.5 text-center text-xs font-bold text-rose-700">
                호스트에 의해 취소된 모임입니다.
              </div>
            ) : isHost ? (
              <div className="flex items-center justify-between rounded-[10px] bg-[#eef2f7] px-3.5 py-2.5 text-xs font-bold text-[#1f3b5c]">
                <span>내가 개설한 모임입니다</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCancelEvent}
                  className="text-rose-600 hover:underline"
                >
                  모임 취소
                </button>
              </div>
            ) : myRsvp ? (
              <div className="space-y-2.5">
                <div
                  className={`flex items-center justify-between rounded-[11px] px-3.5 py-2.5 text-xs font-bold ${
                    myRsvp.status === "confirmed"
                      ? "bg-[#e4f5ec] text-[#0d7a48]"
                      : myRsvp.status === "pending"
                      ? "bg-amber-50 text-amber-800"
                      : "bg-[#eceef1] text-[#4b525c]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {myRsvp.status === "confirmed" ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                    {myRsvp.status === "confirmed"
                      ? "참가 확정 완료!"
                      : myRsvp.status === "pending"
                      ? "호스트 승인 대기 중"
                      : "대기자 명단 등록됨"}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCancelMyRsvp}
                    className="inline-flex items-center gap-1 rounded-[7px] bg-white/80 px-2 py-1 text-[11px] font-semibold text-[#5f6570] hover:bg-white hover:text-rose-600"
                  >
                    <UserMinus className="h-3 w-3" />
                    신청 취소
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRsvp} className="space-y-2.5">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="호스트에게 한마디 (예: 5:30 페이스 가능합니다 / 첫 트레일 참여예요)"
                  className="w-full rounded-[10px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-xs font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[11px] bg-[#131517] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-black active:scale-[0.99] disabled:opacity-60"
                >
                  <UserCheck className="h-4 w-4" />
                  <span>
                    {busy
                      ? "처리 중..."
                      : !user
                      ? "로그인하고 참가 신청하기"
                      : event.require_approval
                      ? "참가 승인 요청하기"
                      : isFull
                      ? "대기자 신청하기"
                      : "참가 신청하기"}
                  </span>
                </button>
              </form>
            )}

            {/* Open Chat Link (Unlocked for Confirmed Guests & Host) */}
            {event.open_chat_url && (
              <div className="border-t border-black/[0.06] pt-2.5">
                {canSeeOpenChat ? (
                  <a
                    href={event.open_chat_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-[#fee500] py-2 text-xs font-bold text-[#191919] transition hover:brightness-95"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>확정 참가자 오픈채팅방 입장</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <p className="text-center text-[11px] text-[#8a9099]">
                    🔒 오픈채팅/연락처 링크는 참가 확정 시 자동으로 열립니다.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 5. Description */}
        <div className="rounded-[14px] border border-black/[0.07] bg-white p-4">
          <h3 className="mb-2 text-xs font-bold text-[#7d828c]">모임 소개 및 준비물</h3>
          <p className="whitespace-pre-line text-[13px] leading-relaxed text-[#2c3138]">
            {event.description}
          </p>
        </div>

        {/* 6. Host Approval & Check-in Panel (Visible only to Host) */}
        {isHost && (
          <div className="rounded-[14px] border border-[#1d63dc]/25 bg-[#f5f8ff] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1d63dc]">
                <ShieldCheck className="h-4 w-4" />
                호스트 관리 (승인 · 출석 체크)
              </h3>
              <span className="text-[11px] font-semibold text-[#5f6570]">
                대기 {pending.length} · 확정 {confirmed.length}
              </span>
            </div>

            {pending.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-amber-800">승인 대기 중인 신청자</div>
                {pending.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-amber-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#131517]">
                        {r.user?.display_name || "러너"}
                      </div>
                      {r.note && <div className="truncate text-[11px] text-[#6b707a]">{r.note}</div>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleHostDecision(r.id, "confirmed")}
                        className="rounded-[7px] bg-[#0d7a48] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#096239]"
                      >
                        승인
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleHostDecision(r.id, "cancelled")}
                        className="inline-flex items-center rounded-[7px] bg-[#eceef1] p-1 text-[#5f6570] hover:text-rose-600"
                        title="거절"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#3c4149]">확정 참가자 출석 체크</div>
              {confirmed.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-[10px] border border-black/[0.06] bg-white px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#131517]">
                      {r.user?.display_name || "러너"}
                    </span>
                    {r.note && (
                      <span className="ml-1.5 text-[11px] text-[#7d828c]">· {r.note}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleCheckIn(r.id, !r.checked_in)}
                    className={`rounded-[7px] px-2.5 py-1 text-[11px] font-bold transition ${
                      r.checked_in
                        ? "bg-[#e4f5ec] text-[#0d7a48]"
                        : "bg-[#eceef1] text-[#5f6570] hover:bg-[#e2e5ea]"
                    }`}
                  >
                    {r.checked_in ? "✓ 출석 완료" : "출석 체크"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7. Confirmed Participants Roster */}
        <div className="rounded-[14px] border border-black/[0.07] bg-white p-4">
          <h3 className="mb-3 text-xs font-bold text-[#7d828c]">
            함께하는 참여자 ({confirmed.length}명)
          </h3>
          {confirmed.length === 0 ? (
            <p className="text-xs text-[#8a9099]">아직 확정된 참여자가 없습니다. 첫 번째로 신청해 보세요!</p>
          ) : (
            <div className="space-y-2">
              {confirmed.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectUser?.(r.user_id)}
                  className="flex w-full items-center gap-2.5 text-left text-xs hover:opacity-80"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eceef1] text-[10.5px] font-bold text-[#3c4149]">
                    {r.user?.avatar_url ? (
                      <img src={r.user.avatar_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      getInitials(r.user?.display_name || "러너")
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[#131517] hover:underline">
                        {r.user?.display_name || "러너"}
                      </span>
                      {r.user_id === event.host_id && (
                        <span className="rounded bg-[#eef2f7] px-1.5 py-0.2 text-[10px] font-bold text-[#1f3b5c]">
                          호스트
                        </span>
                      )}
                      {r.checked_in && r.user_id !== event.host_id && (
                        <span className="rounded bg-[#e4f5ec] px-1.5 py-0.2 text-[10px] font-bold text-[#0d7a48]">
                          출석
                        </span>
                      )}
                    </div>
                    {r.note && (
                      <p className="truncate text-[11px] text-[#7d828c]">{r.note}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 8. Together Memories — Session Logs Linked to this Event */}
        {(() => {
          const sessionLogs = allLogs.filter(
            (l) => l.linked_event_id === event.id && (l.visibility === "public" || l.user_id === user?.id)
          );
          return (
            <div className="rounded-[14px] border border-black/[0.07] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#131517]">
                  함께 달린 추억 ({sessionLogs.length})
                </h3>
                {onOpenCreateLog && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCreateLog({
                        entry_kind: "session",
                        activity_type: event.activity_type,
                        activity_date: event.start_at.slice(0, 10),
                        title: `${event.title} 함께 달렸어요`,
                        region: event.region,
                        city: event.city,
                        place_name: event.venue,
                        lat: event.lat,
                        lng: event.lng,
                        distance_km: event.distance_km,
                        elevation_gain_m: event.elevation_gain_m,
                        linked_event_id: event.id,
                        cover_theme: event.cover_theme,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-[#131517] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-black"
                  >
                    <Plus className="h-3 w-3" />
                    <span>세션 후기 남기기</span>
                  </button>
                )}
              </div>

              {sessionLogs.length === 0 ? (
                <p className="text-xs text-[#8a9099]">
                  세션을 마친 뒤 사진과 후기를 남기면 이곳과 내 날짜 캘린더에 함께 저장됩니다.
                </p>
              ) : (
                <div className="space-y-2">
                  {sessionLogs.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onSelectLog?.(l)}
                      className="flex w-full items-center gap-2.5 rounded-[10px] border border-black/[0.06] bg-[#fafbfc] p-2 text-left transition hover:border-black/20 hover:bg-white"
                    >
                      <EventPoster
                        activityType={l.activity_type}
                        coverTheme={l.cover_theme}
                        coverImageUrl={l.photos[0] || null}
                        footerLabel={l.activity_date.slice(5)}
                        distanceKm={l.distance_km}
                        region={l.region}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-[#131517]">{l.title}</div>
                        <div className="mt-0.5 text-[11px] text-[#7d828c]">
                          {l.user?.display_name || "러너"} · {l.activity_date}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
};
