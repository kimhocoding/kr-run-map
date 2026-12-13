import React, { useEffect, useState } from "react";
import { Lock, Mail, ShieldCheck, Sparkles, User, X } from "lucide-react";
import { isSupabaseConfigured } from "../../lib/supabase";
import {
  getAvailableAuthProviders,
  loginWithEmailPassword,
  registerWithEmailPassword,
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
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [googleEnabled, setGoogleEnabled] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [demoName, setDemoName] = useState("호진 러너");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !isSupabaseConfigured) return;
    let active = true;
    getAvailableAuthProviders().then((p) => {
      if (active) setGoogleEnabled(p.google);
    });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      let profile: UserProfile;
      if (mode === "signup") {
        if (displayName.trim().length < 1) {
          throw new Error("사용할 닉네임을 입력해 주세요.");
        }
        if (password.length < 6) {
          throw new Error("비밀번호는 6자 이상으로 입력해 주세요.");
        }
        profile = await registerWithEmailPassword(email, password, displayName);
      } else {
        profile = await loginWithEmailPassword(email, password);
      }
      onAuthenticated(profile);
      onClose();
      setPassword("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "로그인 처리 중 오류가 발생했습니다.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const user = signInDemoUser(demoName, email || "runner@backtoraw.kr");
    onAuthenticated(user);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
      <div className="relative w-full max-w-[400px] overflow-hidden rounded-[20px] border border-[#171816]/[0.09] bg-[#fdfcfa] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-6 pb-3">
          <div>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#2d4239] text-white">
              <User className="h-5 w-5" />
            </div>
            <h3 className="text-[20px] font-bold tracking-[-0.02em] text-[#171816]">
              {mode === "signup" ? "5초 간편 가입" : "Back to Raw 로그인"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#686a65]">
              {reason ||
                "세션 개설과 참가 신청(RSVP)을 위해 이메일로 바로 시작하세요."}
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
              {/* Mode Switch: 로그인 | 5초 간편 가입 */}
              <div className="grid grid-cols-2 gap-1 rounded-[11px] bg-[#f2f4f7] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`rounded-[8px] py-1.5 text-xs font-bold transition ${
                    mode === "login"
                      ? "bg-white text-[#131517] shadow-xs"
                      : "text-[#6b707a] hover:text-[#131517]"
                  }`}
                >
                  로그인
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                  }}
                  className={`rounded-[8px] py-1.5 text-xs font-bold transition ${
                    mode === "signup"
                      ? "bg-white text-[#131517] shadow-xs"
                      : "text-[#6b707a] hover:text-[#131517]"
                  }`}
                >
                  5초 간편 가입
                </button>
              </div>

              {/* Google OAuth — rendered ONLY when enabled in Supabase */}
              {googleEnabled && (
                <>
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
                    <span>또는 이메일</span>
                    <span className="h-px flex-1 bg-black/[0.08]" />
                  </div>
                </>
              )}

              {/* Instant Email + Password Form */}
              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === "signup" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#3c4149]">
                      닉네임
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#9aa0a8]" />
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="예: 호진 러너"
                        className="w-full rounded-[10px] border border-black/[0.12] bg-[#f7f8f9] py-2.5 pr-3 pl-9 text-sm font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3c4149]">
                    이메일 주소
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#9aa0a8]" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="runner@example.com"
                      className="w-full rounded-[10px] border border-black/[0.12] bg-[#f7f8f9] py-2.5 pr-3 pl-9 text-sm font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3c4149]">
                    비밀번호 {mode === "signup" && <span className="text-[#8a9099]">(6자 이상)</span>}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#9aa0a8]" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full rounded-[10px] border border-black/[0.12] bg-[#f7f8f9] py-2.5 pr-3 pl-9 text-sm font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-[#2d4239] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-[#1e3028] disabled:opacity-60"
                >
                  {submitting
                    ? "처리 중..."
                    : mode === "signup"
                    ? "가입하고 바로 로그인"
                    : "로그인"}
                </button>
              </form>

              <div className="text-center text-xs text-[#7d828c]">
                {mode === "login" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signup");
                      setError(null);
                    }}
                    className="font-semibold text-[#131517] hover:underline"
                  >
                    처음이신가요? 5초 간편 가입하기 →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                    }}
                    className="font-semibold text-[#131517] hover:underline"
                  >
                    이미 계정이 있으신가요? 로그인 →
                  </button>
                )}
              </div>

              <div className="flex items-center justify-center gap-1 text-[11px] text-[#8a9099]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0d7a48]" />
                <span>이메일 인증 대기 없이 즉시 로그인됩니다</span>
              </div>
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="rounded-[12px] border border-amber-200 bg-amber-50/70 p-3 text-[11.5px] leading-relaxed text-amber-900">
                <div className="mb-1 flex items-center gap-1.5 font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  <span>체험 모드</span>
                </div>
                <p>닉네임을 입력하면 바로 세션을 개설하고 체험할 수 있습니다.</p>
              </div>
              <form onSubmit={handleDemoLogin} className="space-y-3">
                <input
                  type="text"
                  required
                  value={demoName}
                  onChange={(e) => setDemoName(e.target.value)}
                  placeholder="예: 호진 러너"
                  className="w-full rounded-[10px] border border-black/[0.12] bg-[#f7f8f9] px-3 py-2 text-sm font-medium text-[#131517]"
                />
                <button
                  type="submit"
                  className="w-full rounded-[11px] bg-[#131517] py-2.5 text-[13.5px] font-bold text-white"
                >
                  바로 시작하기
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
