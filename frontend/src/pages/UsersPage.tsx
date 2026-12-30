import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api/http';

export const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [f, setF] = useState({ fullName: '', username: '', password: '' });
  const [error, setError] = useState('');
  const load = () => apiRequest<any[]>('/admin/users').then(setUsers).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const send = async (path: string, method: string, body: object) => {
    try {
      setError('');
      await apiRequest(path, { method, body: JSON.stringify(body) });
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <section className="bg-white rounded-2xl border p-5 space-y-3 text-sm">
      <h2 className="font-bold text-base">Nhân viên & tài khoản</h2>
      <div className="flex flex-wrap gap-2">
        {(['fullName', 'username', 'password'] as const).map((k) => (
          <input key={k} className="border rounded-lg px-2 py-1" type={k === 'password' ? 'password' : 'text'}
            placeholder={{ fullName: 'Họ tên', username: 'Tên đăng nhập', password: 'Mật khẩu' }[k]}
            value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        ))}
        <button className="px-3 rounded-lg bg-indigo-600 text-white" onClick={() => send('/admin/users', 'POST', f)}>Thêm nhân viên</button>
      </div>
      {error && <p className="text-rose-600">{error}</p>}
      {users.map((u) => (
        <p key={u.id} className="flex justify-between">
          <span>{u.fullName} ({u.username}) · {u.role}</span>
          <button className="text-indigo-600" onClick={() => send(`/admin/users/${u.id}/role`, 'PATCH', { role: u.role, isActive: !u.isActive })}>
            {u.isActive ? 'Khóa' : 'Mở khóa'}
          </button>
        </p>
      ))}
    </section>
  );
};
