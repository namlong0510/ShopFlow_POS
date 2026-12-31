import React, { useState } from 'react';
import { apiRequest, AuthSession, setSession } from '../api/http';

interface Props {
  onClose: () => void;
  onSuccess: (session: AuthSession) => void;
}

export const ChangePasswordModal: React.FC<Props> = ({ onClose, onSuccess }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp');
      return;
    }
    setLoading(true);
    try {
      const updated = await apiRequest<AuthSession>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      setSession(updated);
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Đổi mật khẩu thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Đổi mật khẩu</h2>
        <input
          type="password"
          required
          placeholder="Mật khẩu hiện tại"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
        />
        <input
          type="password"
          required
          placeholder="Mật khẩu mới (>= 6 ký tự)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
        />
        <input
          type="password"
          required
          placeholder="Nhập lại mật khẩu mới"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
        />
        {error && <p className="text-xs text-rose-600 bg-rose-50 px-3 py-2 rounded-lg">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm bg-slate-100 text-slate-700">
            Hủy
          </button>
          <button type="submit" disabled={loading} className="px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white disabled:opacity-60">
            {loading ? 'Đang lưu...' : 'Cập nhật'}
          </button>
        </div>
      </form>
    </div>
  );
};
