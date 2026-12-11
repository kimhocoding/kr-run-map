import React, { useState } from "react";
import { CheckCircle2, Mail, ShieldCheck, Sparkles, User, X } from "lucide-react";
import { isSupabaseConfigured } from "../../lib/supabase";
import {
  requestEmailMagicLink,
  signInDemoUser,
  triggerGoogleLogin,
} from "../../services/communityService";
import type { UserProfile } from "../../types/community";

interface AuthModalProps {
  open: boolean;
  reason?: string;
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  reason,
  onClose,
  onAuthenticated,
}) => {
  const [email, setEmail] = useState("");
  const [demoName, setDemoName] = useState("호진 러너");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSending(true);
    setError(null);
    try {
      await requestEmailMagicLink(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "이메일 전송에 실패했습니다.");
    } finally {
      setSending(false);
    }
  };

  const handleDemoLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const user = signInDemoUser(demoName, email || "runner@runmap.kr");
    onAuthenticated(user);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
      <div className="relative w-full max-w-[400px] overflow-hidden rounded-[20px] border border-black/[0.08] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-6 pb-3">
          <div>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#131517] text-white">
              <User className="h-5 w-5" />
            </div>
            <h3 className="text-[20px] font-bold tracking-[-0.02em] text-[#131517]">
              런맵 커뮤니티 로그인
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#6b707a]">
              {reason ||
                "모임 개설, 참가 신청(RSVP), 노쇼 방지를 위해 Google 또는 이메일로 간편하게 로그인하세요."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-full p-1.5 text-[#7d828c] transition hover:bg-[#f0f1f4] hover:text-[#131517]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 pb-6 pt-2 space-y-4">
          {isSupabaseConfigured ? (
            <>
              {/* Google OAuth */}
              <button
                type="button"
                onClick={() => triggerGoogleLogin()}
                className="flex w-full items-center justify-center gap-2.5 rounded-[11px] border border-black/[0.12] bg-white py-2.5 text-[13.5px] font-bold text-[#131517] shadow-xs transition hover:bg-[#f7f8f9]"
              >
                <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Google 계정으로 계속하기</span>
              </button>

              <div className="flex items-center gap-2 text-[11px] font-medium text-[#9aa0a8]">
                <span className="h-px flex-1 bg-black/[0.08]" />
                <span>또는 이메일로 로그인</span>
                <span className="h-px flex-1 bg-black/[0.08]" />
              </div>

              {sent ? (
                <div className="rounded-[12px] border border-[#0d7a48]/25 bg-[#e4f5ec]/60 p-4 text-center">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-[#0d7a48]" />
                  <p className="mt-2 text-xs font-bold text-[#0b5e38]">
                    로그인 링크를 이메일로 보냈습니다!
                  </p>
                  <p className="mt-1 text-[11.5px] text-[#0b5e38]/80">
                    <strong>{email}</strong> 메일함의 링크를 클릭하면 자동 로그인됩니다.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleMagicLink} className="space-y-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#3c4149]">
                      이메일 주소
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="runner@example.com"
                      className="w-full rounded-[10px] border border-black/[0.12] bg-[#f7f8f9] px-3 py-2.5 text-sm font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517] focus:bg-white focus:outline-none"
                    />
                  </div>
                  {error && <p className="text-xs font-semibold text-[#d93025]">{error}</p>}
                  <button
                    type="submit"
                    disabled={sending}
                    className="flex w-full items-center justify-center gap-1.5 rounded-[11px] bg-[#131517] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-black disabled:opacity-60"
                  >
                    <Mail className="h-4 w-4" />
                    <span>{sending ? "전송 중..." : "이메일로 로그인 링크 받기"}</span>
                  </button>
                </form>
              )}

              <div className="flex items-center justify-center gap-1 text-[11px] text-[#8a9099]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0d7a48]" />
                <span>Supabase Auth 보안 인증 연동됨</span>
              </div>
            </>
          ) : (
            /* Preview Mode (before VITE_SUPABASE_URL / ANON_KEY are set) */
            <div className="space-y-3.5">
              <div className="rounded-[12px] border border-amber-200 bg-amber-50/70 p-3 text-[11.5px] leading-relaxed text-amber-900">
                <div className="mb-1 flex items-center gap-1.5 font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  <span>Supabase 실시간 DB 연결 전 체험 모드</span>
                </div>
                <p>
                  지금은 브라우저 로컬에 저장되는 체험 모드입니다. GitHub Secrets에 Supabase 키
                  2개를 등록하면 즉시 Google/이메일 로그인과 전 세계 실시간 동기화가 켜집니다.
                </p>
              </div>

              <form onSubmit={handleDemoLogin} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3c4149]">
                    러너 닉네임 *
                  </label>
                  <input
                    type="text"
                    required
                    value={demoName}
                    onChange={(e) => setDemoName(e.target.value)}
                    placeholder="예: 호진 러너"
                    className="w-full rounded-[10px] border border-black/[0.12] bg-[#f7f8f9] px-3 py-2 text-sm font-medium text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3c4149]">
                    이메일 (선택)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="runner@runmap.kr"
                    className="w-full rounded-[10px] border border-black/[0.12] bg-[#f7f8f9] px-3 py-2 text-sm font-medium text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-[11px] bg-[#131517] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-black"
                >
                  체험 계정으로 바로 시작하기
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
