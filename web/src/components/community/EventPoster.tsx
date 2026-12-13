import React from "react";
import { Compass, Footprints, Mountain, Trees } from "lucide-react";
import { ACTIVITY_META, COVER_THEMES, type ActivityType } from "../../types/community";

interface EventPosterProps {
  title?: string;
  activityType: ActivityType;
  coverTheme: string;
  coverImageUrl?: string | null;
  startAt?: string;
  footerLabel?: string;
  distanceKm?: number | null;
  region?: string;
  size?: "sm" | "md" | "lg" | "studio";
  cancelled?: boolean;
}

const ActivityIcon: React.FC<{ type: ActivityType; className?: string }> = ({
  type,
  className = "h-3.5 w-3.5",
}) => {
  if (type === "trail") return <Mountain className={className} />;
  if (type === "hiking") return <Compass className={className} />;
  if (type === "trekking") return <Trees className={className} />;
  return <Footprints className={className} />;
};

export const EventPoster: React.FC<EventPosterProps> = ({
  activityType,
  coverTheme,
  coverImageUrl,
  startAt,
  footerLabel,
  distanceKm,
  region,
  size = "md",
  cancelled = false,
}) => {
  const theme = COVER_THEMES.find((t) => t.id === coverTheme) || COVER_THEMES[0];
  const meta = ACTIVITY_META[activityType];

  const sizeClass =
    size === "sm"
      ? "h-16 w-16 rounded-[10px]"
      : size === "lg"
      ? "h-[112px] w-[112px] rounded-[14px]"
      : size === "studio"
      ? "aspect-square w-full rounded-[16px]"
      : "h-[96px] w-[96px] sm:h-[104px] sm:w-[104px] rounded-[12px]";

  const dObj = startAt ? new Date(startAt) : null;
  const dateLabel =
    footerLabel ??
    (dObj && !Number.isNaN(dObj.getTime())
      ? `${dObj.getMonth() + 1}월 ${dObj.getDate()}일`
      : "일정 미정");
  const timeLabel =
    dObj && !Number.isNaN(dObj.getTime())
      ? `${String(dObj.getHours()).padStart(2, "0")}:${String(dObj.getMinutes()).padStart(2, "0")}`
      : "";

  const distText = distanceKm ? `${distanceKm}K` : meta.shortLabel;

  return (
    <div
      className={`relative shrink-0 overflow-hidden select-none shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] ${sizeClass} ${
        cancelled ? "opacity-55 grayscale" : ""
      }`}
      style={{
        background: coverImageUrl ? "#131517" : theme.bg,
        color: coverImageUrl ? "#ffffff" : theme.text,
      }}
    >
      {coverImageUrl ? (
        <>
          <img
            src={coverImageUrl}
            alt={meta.label}
            className="h-full w-full object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/30" />
        </>
      ) : (
        <>
          <div className="btr-contour-bg-dark pointer-events-none absolute inset-0 opacity-80" />
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
          {activityType === "trail" || activityType === "hiking" ? (
            <>
              <path
                d="M0 104 L30 62 L54 80 L84 36 L120 76 L120 120 L0 120 Z"
                fill={theme.accent}
                fillOpacity="0.14"
              />
              <path
                d="M0 104 L30 62 L54 80 L84 36 L120 76"
                fill="none"
                stroke={theme.accent}
                strokeWidth="1.4"
                strokeOpacity="0.45"
              />
              <circle cx="84" cy="36" r="2.6" fill={theme.accent} fillOpacity="0.85" />
            </>
          ) : activityType === "trekking" ? (
            <>
              <path
                d="M-5 98 Q 35 66, 62 78 T 128 40"
                fill="none"
                stroke={theme.accent}
                strokeWidth="1.5"
                strokeDasharray="4 4"
                strokeOpacity="0.55"
              />
              <path
                d="M-5 112 Q 42 82, 74 92 T 128 62"
                fill="none"
                stroke={theme.accent}
                strokeWidth="1"
                strokeOpacity="0.3"
              />
            </>
          ) : (
            <>
              <circle
                cx="96"
                cy="24"
                r="42"
                fill="none"
                stroke={theme.accent}
                strokeWidth="1"
                strokeOpacity="0.24"
              />
              <circle
                cx="96"
                cy="24"
                r="26"
                fill="none"
                stroke={theme.accent}
                strokeWidth="1"
                strokeOpacity="0.18"
              />
              <path
                d="M8 94 C 36 86, 54 64, 114 54"
                fill="none"
                stroke={theme.accent}
                strokeWidth="1.5"
                strokeDasharray="5 4"
                strokeOpacity="0.5"
              />
            </>
          )}
          </svg>
        </>
      )}

      <div
        className={`relative z-10 flex h-full flex-col justify-between ${
          size === "studio" ? "p-5" : size === "sm" ? "p-2" : "p-2.5"
        }`}
      >
        <div
          className="flex items-center justify-between gap-1 font-bold tracking-tight"
          style={{
            fontSize: size === "studio" ? 13 : size === "sm" ? 9 : 10,
            color: coverImageUrl ? "rgba(255,255,255,0.9)" : theme.muted,
          }}
        >
          <span className="inline-flex items-center gap-1 truncate">
            <ActivityIcon type={activityType} className={size === "studio" ? "h-4 w-4" : "h-3 w-3"} />
            <span>{region || meta.label}</span>
          </span>
        </div>

        <div>
          <div
            className="font-extrabold leading-none tracking-[-0.03em] tabular-nums"
            style={{
              fontSize: size === "studio" ? 42 : size === "lg" ? 24 : size === "sm" ? 15 : 20,
            }}
          >
            {distText}
          </div>
          {size !== "sm" && (
            <div
              className="mt-1 font-bold tracking-[0.06em]"
              style={{
                fontSize: size === "studio" ? 12 : 8.5,
                color: coverImageUrl ? "rgba(255,255,255,0.86)" : theme.muted,
              }}
            >
              {meta.enLabel}
            </div>
          )}
        </div>

        <div
          className="flex items-center justify-between border-t pt-1 font-semibold tabular-nums"
          style={{
            borderColor: coverImageUrl ? "rgba(255,255,255,0.25)" : `${theme.accent}33`,
            fontSize: size === "studio" ? 13 : size === "sm" ? 8.5 : 9.5,
            color: coverImageUrl ? "rgba(255,255,255,0.92)" : theme.muted,
          }}
        >
          <span>{dateLabel}</span>
          <span>{cancelled ? "취소됨" : timeLabel}</span>
        </div>
      </div>
    </div>
  );
};
