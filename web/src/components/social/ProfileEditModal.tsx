import React, { useEffect, useState } from "react";
import { Camera, Loader2, Save, User, X } from "lucide-react";
import type { UserProfile } from "../../types/community";
import { updateMyProfile, uploadOutdoorPhoto } from "../../services/socialService";

interface ProfileEditModalProps {
  open: boolean;
  user: UserProfile | null;
  onClose: () => void;
  onSaved: (updated: UserProfile) => void;
}

const REGIONS = [
  "서울",
  "경기",
  "인천",
  "강원",
  "충북",
  "충남",
  "대전",
  "세종",
  "전북",
  "전남",
  "광주",
  "경북",
  "경남",
  "대구",
  "울산",
  "부산",
  "제주",
];

export const ProfileEditModal: React.FC<ProfileEditModalProps> = ({
  open,
  user,
  onClose,
  onSaved,
}) => {
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bio, setBio] = useState("");
  const [homeRegion, setHomeRegion] = useState("");
  const [preferredPace, setPreferredPace] = useState("");
  const [prSummary, setPrSummary] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [stravaUrl, setStravaUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setDisplayName(user.display_name || "");
    setAvatarUrl(user.avatar_url || null);
    setBio(user.bio || "");
    setHomeRegion(user.home_region || "");
    setPreferredPace(user.preferred_pace || "");
    setPrSummary(user.pr_summary || "");
    setInstagramHandle(user.instagram_handle || "");
    setStravaUrl(user.strava_url || "");
    setError(null);
  }, [open, user]);

  if (!open || !user) return null;

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setError(null);
    try {
      const url = await uploadOutdoorPhoto(file, user.id, "avatars");
      setAvatarUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "프로필 사진 업로드 실패");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setError("닉네임을 입력해 주세요.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateMyProfile(user.id, {
        display_name: displayName,
        avatar_url: avatarUrl,
        bio,
        home_region: homeRegion,
        preferred_pace: preferredPace,
        pr_summary: prSummary,
        instagram_handle: instagramHandle,
        strava_url: stravaUrl,
      });
      onSaved({ ...user, ...updated });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "프로필 저장 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1020] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
      <div className="relative flex max-h-[90dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-[22px] border border-black/[0.08] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-3.5">
          <h3 className="text-[15.5px] font-bold text-[#131517]">프로필 편집</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-full p-1 text-[#7d828c] hover:bg-[#f0f1f4] hover:text-[#131517]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Avatar Upload */}
          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-[#eceef1] ring-2 ring-black/[0.06]">
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[#6b707a]">
                  <User className="h-7 w-7" />
                </div>
              )}
              {uploadingAvatar && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              )}
            </div>
            <div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#eceef1] px-3.5 py-1.5 text-xs font-bold text-[#131517] transition hover:bg-[#e2e5ea]">
                <Camera className="h-3.5 w-3.5" />
                <span>프로필 사진 변경</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarFile}
                  disabled={uploadingAvatar}
                />
              </label>
              <p className="mt-1 text-[11px] text-[#8a9099]">자동으로 가벼운 WebP로 압축 저장됩니다.</p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#3c4149]">닉네임 *</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={30}
                className="w-full rounded-[10px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-sm font-semibold text-[#131517] focus:border-[#131517]/40 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#3c4149]">한줄 소개</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={2}
                maxLength={180}
                placeholder="예: 한강 새벽 이지런과 주말 북한산 트레일러닝을 즐깁니다."
                className="w-full resize-none rounded-[10px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-xs font-medium text-[#131517] focus:border-[#131517]/40 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3c4149]">주 활동 지역</label>
                <select
                  value={homeRegion}
                  onChange={(e) => setHomeRegion(e.target.value)}
                  className="w-full rounded-[10px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-xs font-semibold text-[#131517] focus:border-[#131517]/40 focus:bg-white focus:outline-none"
                >
                  <option value="">선택 안 함</option>
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3c4149]">선호 페이스 / 레벨</label>
                <input
                  type="text"
                  value={preferredPace}
                  onChange={(e) => setPreferredPace(e.target.value)}
                  placeholder="예: 5:15/km · 중급"
                  className="w-full rounded-[10px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-xs font-medium text-[#131517] focus:border-[#131517]/40 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#3c4149]">대표 기록 (PR / 완등)</label>
              <input
                type="text"
                value={prSummary}
                onChange={(e) => setPrSummary(e.target.value)}
                placeholder="예: 10K 39:30 · 풀코스 3:15 · 100대 명산 15곳"
                className="w-full rounded-[10px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-xs font-medium text-[#131517] focus:border-[#131517]/40 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3c4149]">Instagram 아이디</label>
                <input
                  type="text"
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value)}
                  placeholder="@없이 입력"
                  className="w-full rounded-[10px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-xs font-medium text-[#131517] focus:border-[#131517]/40 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3c4149]">Strava 프로필 URL</label>
                <input
                  type="url"
                  value={stravaUrl}
                  onChange={(e) => setStravaUrl(e.target.value)}
                  placeholder="https://strava.com/..."
                  className="w-full rounded-[10px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-xs font-medium text-[#131517] focus:border-[#131517]/40 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-[10px] bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || uploadingAvatar}
            className="flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#131517] py-2.5 text-sm font-bold text-white transition hover:bg-black disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>프로필 저장</span>
          </button>
        </form>
      </div>
    </div>
  );
};
