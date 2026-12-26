import { useState, useEffect, useRef } from 'react';
import { KeyRound, Lock, ShieldCheck, LogOut, User, Check, Camera, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/auth.service';
import { useNavigate } from 'react-router-dom';
import { LogoutModal } from '../../components/modals/LogoutModal';

function resizeImageToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function SuperAdminProfile() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const [name, setName] = useState(user?.name || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [profileImage, setProfileImage] = useState(user?.profileImage || '');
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
          setProfileImage(res.data.profileImage || '');
          updateUser({
            name: res.data.name,
            phoneNumber: res.data.phoneNumber,
            profileImage: res.data.profileImage,
          });
        }
      } catch {
        // Ignore
      }
    };
    loadProfile();
  }, []);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setSavingProfile(true);
      const dataUrl = await resizeImageToDataUrl(file);
      setProfileImage(dataUrl);
      const res = await authService.updateProfile({ name: name || user?.name || 'Super Admin', phoneNumber, profileImage: dataUrl });
      if (res.success && res.data) {
        updateUser({ profileImage: res.data.profileImage });
        setProfileMsg({ type: 'success', text: 'Profile photo updated' });
      }
    } catch {
      setProfileMsg({ type: 'error', text: 'Could not update profile photo' });
    } finally {
      setSavingProfile(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    try {
      setSavingProfile(true);
      setProfileImage('');
      await authService.updateProfile({ name: name || user?.name || 'Super Admin', phoneNumber, profileImage: '' });
      updateUser({ profileImage: undefined });
      setProfileMsg({ type: 'success', text: 'Profile photo removed' });
    } catch {
      setProfileMsg({ type: 'error', text: 'Failed to remove photo' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      setProfileMsg(null);
      const res = await authService.updateProfile({ name, phoneNumber, profileImage });
      if (res.success && res.data) {
        updateUser({ name: res.data.name, phoneNumber: res.data.phoneNumber, profileImage: res.data.profileImage });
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
    <div className="flex flex-col w-full h-full p-4 sm:p-6 lg:p-8 overflow-y-auto">
      {/* Top Header */}
      <header className="flex items-center justify-between mb-8 lg:mb-12 shrink-0 border-b border-white/5 pb-5 lg:pb-6">
        <h1 className="text-[26px] font-bold text-white tracking-wide">
          Profile
        </h1>
      </header>

      {/* Centered Content */}
      <div className="flex-1 flex flex-col items-center max-w-2xl mx-auto w-full">
        {/* Account Details Card */}
        <div className="bg-[#12161D] border border-white/5 rounded-xl w-full p-8 shadow-2xl mb-8">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-4">
              <div className="relative">
                {profileImage ? (
                  <img src={profileImage} alt={user?.name || 'Super Admin'} className="w-14 h-14 rounded-xl object-cover border border-white/10" />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 shrink-0">
                    <User className="w-6 h-6 text-[#60A5FA]" />
                  </div>
                )}
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Change photo"
                  className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#1C64F2] text-white flex items-center justify-center shadow"
                >
                  <Camera className="w-3 h-3" />
                </button>
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Account Details</h3>
                <p className="text-gray-400 text-sm">{user?.email}</p>
              </div>
            </div>
            {profileImage && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="text-xs text-gray-400 hover:text-red-400 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove Photo
              </button>
            )}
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
