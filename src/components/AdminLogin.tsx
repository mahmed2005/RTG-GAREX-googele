import React, { useState, useEffect } from 'react';
import { Lock, User, KeyRound, ShieldAlert, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface AdminLoginProps {
  onLoginSuccess: () => void;
  onCancel: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onLoginSuccess, onCancel }) => {
  const { adminAuthStatus, refreshAdminAuthStatus, submitAdminAuth } = useStore();
  const [username, setUsername] = useState(adminAuthStatus?.usernameHint || 'admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    refreshAdminAuthStatus().then((status) => {
      if (status?.usernameHint) {
        setUsername((prev) => prev || status.usernameHint || 'admin');
      }
    });
  }, []);

  const isSetupMode = adminAuthStatus ? !adminAuthStatus.configured : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = username.trim() || 'admin';
    if (!password) {
      setError('يرجى إدخال كلمة المرور');
      return;
    }

    if (isSetupMode) {
      if (password.length < 6) {
        setError('يجب أن تتكون كلمة المرور من 6 أحرف أو أرقام على الأقل (مثال: محمد123 أو 123456)');
        return;
      }
      if (password !== confirmPassword) {
        setError('كلمة المرور وتأكيدها غير متطابقتين');
        return;
      }
    }

    setLoading(true);
    try {
      const result = await submitAdminAuth(
        isSetupMode ? 'claim' : 'login',
        cleanUser,
        password
      );

      if (!result.success) {
        setError(result.message || 'اسم المستخدم أو كلمة المرور غير صحيحة!');
        return;
      }

      onLoginSuccess();
    } catch {
      setError('تعذر الاتصال للتحقق من الصلاحيات. تأكد من رابط Google Apps Script ثم حاول مجدداً.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-[85vh] flex items-center justify-center px-4 py-12 text-right">
      <div className="max-w-md w-full bg-[#12141e] border border-white/10 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        {/* Ambient Top Glow */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-red-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="text-center mb-8 relative z-10">
          <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl border mb-4 shadow-inner ${
            isSetupMode
              ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-400'
              : 'bg-red-600/10 border-red-500/30 text-red-500'
          }`}>
            {isSetupMode ? <ShieldCheck className="w-8 h-8" /> : <Lock className="w-8 h-8" />}
          </div>
          <h2 className="text-2xl font-black text-white mb-2">
            {isSetupMode ? 'تفعيل أمان لوحة الإدارة' : 'تسجيل دخول الإدارة'}
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {isSetupMode
              ? 'الإعداد الأولي: قم بتعيين اسم المستخدم وكلمة المرور المشفرة (6 أحرف فأكثر) لحفظها في المتجر وGoogle Sheets.'
              : 'صفحة خاصة بالمسؤولين فقط — يتم التحقق وتشفير الجلسة مع الخادم وGoogle Sheets.'}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2 animate-shake text-right">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5 text-right">
              اسم المستخدم
            </label>
            <div className="relative">
              <input
                id="admin-login-username"
                type="text"
                dir="rtl"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="مثال: admin أو الأدمن"
                className="w-full bg-[#181b27] border border-white/10 rounded-xl py-3 px-4 pr-10 text-white text-sm outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/50 transition-all text-right"
              />
              <User className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5 text-right">
              {isSetupMode ? 'كلمة المرور الجديدة (6 أحرف أو أرقام فأكثر)' : 'كلمة المرور'}
            </label>
            <div className="relative">
              <input
                id="admin-login-password"
                type="password"
                dir="rtl"
                required
                autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#181b27] border border-white/10 rounded-xl py-3 px-4 pr-10 text-white text-sm outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/50 transition-all text-right"
              />
              <KeyRound className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3 pointer-events-none" />
            </div>
          </div>

          {isSetupMode && (
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 text-right">
                تأكيد كلمة المرور الجديدة
              </label>
              <div className="relative">
                <input
                  id="admin-login-confirm-password"
                  type="password"
                  dir="rtl"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#181b27] border border-white/10 rounded-xl py-3 px-4 pr-10 text-white text-sm outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all text-right"
                />
                <CheckCircle2 className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3 pointer-events-none" />
              </div>
            </div>
          )}

          <div className="pt-2">
            <button
              id="admin-login-submit-btn"
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white rounded-xl font-bold text-sm shadow-xl shadow-red-950/50 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>{isSetupMode ? 'تفعيل وحفظ بيانات الإدارة' : 'دخول إلى لوحة التحكم'}</span>
                </>
              )}
            </button>
          </div>
        </form>

        <div className="mt-6 pt-6 border-t border-white/5 flex items-center justify-between text-xs text-slate-400">
          <button
            type="button"
            onClick={onCancel}
            className="hover:text-white transition-colors flex items-center gap-1.5"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للمتجر</span>
          </button>
          <span className="text-[11px] text-slate-500">حماية موثقة ومتزامنة</span>
        </div>
      </div>
    </div>
  );
};
