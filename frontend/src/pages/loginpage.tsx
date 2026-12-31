import React, { useState } from 'react';
import { apiRequest, AuthSession, setSession } from '../api/http';

interface LoginPageProps {
  onSuccess: (session: AuthSession) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const quickFill = (u: string) => {
    setMode('login');
    setUsername(u);
    setPassword('');
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'reset') {
        if (password.length < 6) {
          throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự');
        }
        if (password !== confirmPassword) {
          throw new Error('Mật khẩu xác nhận không khớp');
        }
        await apiRequest('/auth/reset-password-by-phone', {
          method: 'POST',
          body: JSON.stringify({
            username: username.trim(),
            phone: phone.trim(),
            newPassword: password
          })
        });
        setNotice('Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.');
        setMode('login');
        setPassword('');
        setConfirmPassword('');
        return;
      }

      const session =
        mode === 'login'
          ? await apiRequest<AuthSession>('/auth/login', {
              method: 'POST',
              body: JSON.stringify({ username: username.trim(), password })
            })
          : await apiRequest<AuthSession>('/auth/register', {
              method: 'POST',
              body: JSON.stringify({
                username: username.trim(),
                password,
                fullName: fullName.trim(),
                phone: phone.trim(),
                address: address.trim()
              })
            });
      setSession(session);
      onSuccess(session);
    } catch (err: any) {
      setError(err.message || 'Thao tác thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-7 space-y-5">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white font-extrabold text-xl flex items-center justify-center mx-auto shadow-lg">
            SF
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-3">ShopFlow POS</h1>
          <p className="text-xs text-slate-500 mt-1">
            {mode === 'login'
              ? 'Đăng nhập theo phân quyền'
              : mode === 'register'
                ? 'Đăng ký tài khoản Khách hàng'
                : 'Lấy lại mật khẩu bằng SĐT (Khách hàng)'}
          </p>
        </div>

        <div className="grid grid-cols-3 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); setNotice(''); }}
            className={`py-2 rounded-lg transition ${mode === 'login' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); setNotice(''); setUsername(''); setPassword(''); }}
            className={`py-2 rounded-lg transition ${mode === 'register' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500'}`}
          >
            Đăng ký khách
          </button>
          <button
            type="button"
            onClick={() => { setMode('reset'); setError(''); setNotice(''); setPassword(''); setConfirmPassword(''); }}
            className={`py-2 rounded-lg transition ${mode === 'reset' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-500'}`}
          >
            Quên MK?
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tên đăng nhập</label>
            <input
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nhập tên đăng nhập"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          {mode === 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Số điện thoại đã đăng ký</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0901234567"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-amber-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {mode === 'reset' ? 'Mật khẩu mới (>= 6 ký tự)' : 'Mật khẩu'}
            </label>
            <input
              required
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'reset' ? 'Nhập mật khẩu mới' : 'Nhập mật khẩu'}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          {mode === 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Xác nhận mật khẩu mới</label>
              <input
                required
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-amber-500"
              />
            </div>
          )}

          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Họ và tên</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Số điện thoại</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901234567"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Địa chỉ</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Hà Nội"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>
            </>
          )}

          {notice && <p className="text-xs font-medium text-emerald-700 bg-emerald-50 px-3 py-2 rounded-lg">{notice}</p>}
          {error && <p className="text-xs font-medium text-rose-600 bg-rose-50 px-3 py-2 rounded-lg">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-2.5 rounded-xl text-white font-bold text-sm transition ${
              mode === 'login'
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : mode === 'register'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-amber-600 hover:bg-amber-700'
            } disabled:opacity-60`}
          >
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập'
                : mode === 'register'
                  ? 'Tạo tài khoản khách hàng'
                  : 'Đặt lại mật khẩu'}
          </button>
        </form>

        {import.meta.env.DEV && mode === 'login' && (
          <div className="border-t pt-4 space-y-2">
            <p className="text-[11px] text-center font-semibold text-slate-400 uppercase">Chọn nhanh tên tài khoản (DEV)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold">
              <button type="button" onClick={() => quickFill('admin')} className="py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200">Admin</button>
              <button type="button" onClick={() => quickFill('quanly')} className="py-2 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200">Quản lý</button>
              <button type="button" onClick={() => quickFill('staff')} className="py-2 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200">Nhân viên</button>
              <button type="button" onClick={() => quickFill('khach1')} className="py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200">Khách hàng</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
