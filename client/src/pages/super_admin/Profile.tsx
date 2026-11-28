import { useState, useEffect } from 'react';
import { KeyRound, Lock, ShieldCheck, LogOut, User, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/auth.service';
import { useNavigate } from 'react-router-dom';
import { LogoutModal } from '../../components/modals/LogoutModal';

export function SuperAdminProfile() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const [name, setName] = useState(user?.name || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await authService.getProfile();
        if (res.success && res.data) {
          setName(res.data.name || '');
          setPhoneNumber(res.data.phoneNumber || '');
          updateUser({ name: res.data.name, phoneNumber: res.data.phoneNumber });
        }
      } catch {
        // Ignore
      }
    };
    loadProfile();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      setProfileMsg(null);
      const res = await authService.updateProfile({ name, phoneNumber });
      if (res.success && res.data) {
        updateUser({ name: res.data.name, phoneNumber: res.data.phoneNumber });
        setProfileMsg({ type: 'success', text: 'Profile updated successfully' });
      }
    } catch (err: any) {
      setProfileMsg({ type: 'error', text: err.response?.data?.error || 'Failed to update profile' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: 'error', text: 'New passwords do not match' });
      return;
    }
    try {
      setSavingPw(true);
      setPwMsg(null);
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg({ type: 'success', text: 'Password updated successfully' });
    } catch (err: any) {
      setPwMsg({ type: 'error', text: err.response?.data?.error || 'Failed to update password' });
    } finally {
      setSavingPw(false);
    }
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
      logout();
      navigate('/login');
    } catch {
      logout();
      navigate('/login');
    }
  };

  return (
    <div className="flex flex-col w-full h-full p-8 overflow-y-auto">
      {/* Top Header */}
      <header className="flex items-center justify-between mb-12 shrink-0 border-b border-white/5 pb-6">
        <h1 className="text-[26px] font-bold text-white tracking-wide">
          Profile
        </h1>
      </header>

      {/* Centered Content */}
      <div className="flex-1 flex flex-col items-center max-w-2xl mx-auto w-full">
        {/* Account Details Card */}
        <div className="bg-[#12161D] border border-white/5 rounded-xl w-full p-8 shadow-2xl mb-8">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 shrink-0">
              <User className="w-6 h-6 text-[#60A5FA]" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Account Details</h3>
              <p className="text-gray-400 text-sm">{user?.email}</p>
            </div>
          </div>

          {profileMsg && (
            <div className={`mb-4 px-4 py-2.5 rounded-lg text-xs font-semibold ${
              profileMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
            }`}>
              {profileMsg.text}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-medium text-gray-400 mb-2 uppercase tracking-wide">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#1A1F29] border border-white/5 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-[#60A5FA]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-gray-400 mb-2 uppercase tracking-wide">Phone Number</label>
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Optional"
                className="w-full bg-[#1A1F29] border border-white/5 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-[#60A5FA]"
              />
            </div>
            <div className="md:col-span-2 flex justify-end mt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 rounded-lg bg-[#1C64F2] hover:bg-[#1A56DB] text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50"
              >
                <Check className="w-4 h-4" /> {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>

        {/* Security Card */}
        <div className="bg-[#12161D] border border-white/5 rounded-xl w-full p-8 relative overflow-hidden shadow-2xl mb-12 border-l-4 border-l-[#60A5FA]">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 shrink-0">
              <KeyRound className="w-6 h-6 text-gray-300" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Change Password</h3>
              <p className="text-gray-400 text-sm">Update your encryption access keys.</p>
            </div>
          </div>

          {pwMsg && (
            <div className={`mb-4 px-4 py-2.5 rounded-lg text-xs font-semibold ${
              pwMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
            }`}>
              {pwMsg.text}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-6">
            <div>
              <label className="block text-[13px] font-medium text-gray-400 mb-2 uppercase tracking-wide">
                Current Password
              </label>
              <div className="relative">
                <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full bg-[#1A1F29] border border-transparent rounded-lg pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-white/10 transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[13px] font-medium text-gray-400 mb-2 uppercase tracking-wide">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full bg-[#1A1F29] border border-transparent rounded-lg pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-white/10 transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-gray-400 mb-2 uppercase tracking-wide">
                  Confirm New
                </label>
                <div className="relative">
                  <ShieldCheck className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full bg-[#1A1F29] border border-transparent rounded-lg pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-white/10 transition-colors"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPw}
              className="w-full mt-4 bg-[#93C5FD] hover:bg-[#BFDBFE] disabled:opacity-50 text-[#1E3A8A] font-bold text-[14px] py-4 rounded-lg uppercase tracking-wider transition-colors shadow-[0_0_20px_rgba(147,197,253,0.3)]"
            >
              {savingPw ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* Logout Section */}
        <div className="text-center mb-12">
          <button
            onClick={() => setIsLogoutModalOpen(true)}
            className="flex items-center gap-3 mx-auto px-6 py-3 rounded-lg border border-[#FF3B30]/30 text-[#FF3B30] hover:bg-[#FF3B30]/10 font-bold text-[14px] tracking-wider transition-colors uppercase"
          >
            <LogOut className="w-4 h-4" />
            Logout System
          </button>
        </div>
      </div>

      <LogoutModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}
