import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/auth.service';
import { LogoutModal } from '../../components/modals/LogoutModal';
import { User, Mail, Shield, ShieldCheck, Edit2, Key, Check, X, Phone, Camera, Trash2, LogOut } from 'lucide-react';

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
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function CandidateProfile({ embedded = false }: { embedded?: boolean } = {}) {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [profileImage, setProfileImage] = useState(user?.profileImage || '');
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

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
            authProvider: res.data.authProvider,
          });
        }
      } catch {
        // Fallback to context user
      }
    };
    loadProfile();
  }, []);

  const getInitials = (val: string) => {
    return val
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setProfileImage(dataUrl);
      if (!isEditing) {
        setSavingProfile(true);
        const res = await authService.updateProfile({
          name: name || user?.name || '',
          phoneNumber,
          profileImage: dataUrl,
        });
        if (res.success && res.data) {
          updateUser({
            name: res.data.name,
            phoneNumber: res.data.phoneNumber,
            profileImage: res.data.profileImage,
          });
          setProfileMsg({ type: 'success', text: 'Profile photo updated' });
        }
      }
    } catch {
      setProfileMsg({ type: 'error', text: 'Could not process selected image' });
    } finally {
      setSavingProfile(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    setProfileImage('');
    if (!isEditing) {
      try {
        setSavingProfile(true);
        const res = await authService.updateProfile({
          name: name || user?.name || '',
          phoneNumber,
          profileImage: '',
        });
        if (res.success && res.data) {
          updateUser({ profileImage: undefined });
          setProfileMsg({ type: 'success', text: 'Profile photo removed' });
        }
      } catch {
        setProfileMsg({ type: 'error', text: 'Failed to remove photo' });
      } finally {
        setSavingProfile(false);
      }
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      setProfileMsg(null);
      const res = await authService.updateProfile({ name, phoneNumber, profileImage });
      if (res.success && res.data) {
        updateUser({
          name: res.data.name,
          phoneNumber: res.data.phoneNumber,
          profileImage: res.data.profileImage,
        });
        setIsEditing(false);
        setProfileMsg({ type: 'success', text: 'Profile updated successfully' });
      }
    } catch (err: any) {
      setProfileMsg({ type: 'error', text: err.response?.data?.error || 'Failed to update profile' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleConfirmLogout = () => {
    setIsLogoutModalOpen(false);
    logout();
    navigate('/');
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
      setShowPasswordForm(false);
      setPwMsg({ type: 'success', text: 'Password updated successfully' });
    } catch (err: any) {
      setPwMsg({ type: 'error', text: err.response?.data?.error || 'Failed to update password' });
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className={embedded ? 'flex flex-col gap-8 w-full' : 'flex flex-col gap-6 lg:gap-8 w-full max-w-[1400px] mx-auto h-full overflow-y-auto pb-8 pr-1 sm:pr-4 lg:pr-8 custom-scrollbar'}>
      {/* Header */}
      <header className="flex flex-col gap-2 mb-4">
        <h1 className="text-[28px] font-bold text-white mb-1 tracking-wide">
          My <span className="text-[#00EBD5]">Profile</span>
        </h1>
        <p className="text-white/40 text-[14px] font-medium">Manage your personal information and security settings.</p>
      </header>

      {/* Main Profile Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Avatar & Quick Info */}
        <div className="lg:col-span-1 flex flex-col gap-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[32px] p-[1.5px] bg-gradient-to-br from-[#00EBD5] via-[#0072FF] to-transparent shadow-[0_0_30px_rgba(0,235,213,0.1)] relative group"
          >
            <div className="bg-[#080B12] rounded-[30.5px] p-8 flex flex-col items-center text-center h-full relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-[#00EBD5]/10 to-transparent pointer-events-none" />

              {/* Avatar */}
              <div className="relative mb-6 mt-4">
                <div className="w-[120px] h-[120px] rounded-full bg-gradient-to-br from-[#00EBD5] to-[#0072FF] p-[3px] shadow-[0_0_20px_rgba(0,235,213,0.3)]">
                  <div className="w-full h-full bg-[#050505] rounded-full flex items-center justify-center text-white text-4xl font-orbitron font-bold tracking-widest relative overflow-hidden">
                    {profileImage ? (
                      <img src={profileImage} alt={user?.name || 'Profile'} className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
                        {user?.name ? getInitials(user.name) : 'U'}
                      </>
                    )}
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Change profile photo"
                  className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#00EBD5] text-black flex items-center justify-center shadow-lg hover:brightness-110 transition-all"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>

              {profileImage && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="text-xs text-white/40 hover:text-red-400 flex items-center gap-1 mb-3 transition-colors"
                >
                  <Trash2 className="w-3 h-3" /> Remove Photo
                </button>
              )}

              <h2 className="text-2xl font-bold text-white mb-2">{user?.name || 'User'}</h2>
              <div className="flex items-center gap-2 text-[#00EBD5] text-sm font-medium mb-6 bg-[#00EBD5]/10 px-4 py-1.5 rounded-full">
                <ShieldCheck className="w-4 h-4" />
                <span className="capitalize">{user?.role}</span>
              </div>

              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(true)}
                className="w-full mt-auto py-3 px-5 rounded-2xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-400 text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" /> Log Out
              </button>
            </div>
          </motion.div>
        </div>

        {/* Right Column: Detailed Info */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-[#0A0D14] border border-white/5 rounded-[24px] sm:rounded-[32px] p-5 sm:p-8 relative overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-3">
                <User className="w-5 h-5 text-[#00EBD5]" />
                Personal Details
              </h3>
              {!isEditing && (
                <button
                  onClick={() => setIsEditing(true)}
                  className="text-white/50 hover:text-[#00EBD5] text-sm font-medium flex items-center gap-2 transition-colors"
                >
                  <Edit2 className="w-4 h-4" /> Edit
                </button>
              )}
            </div>

            {profileMsg && (
              <div className={`mb-4 px-4 py-2.5 rounded-xl text-xs font-semibold ${
                profileMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
              }`}>
                {profileMsg.text}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-2">
                <label className="text-white/40 text-sm font-medium">Full Name</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="text-white font-medium text-base bg-black/60 px-5 py-3.5 rounded-2xl border border-[#00EBD5]/40 focus:outline-none"
                  />
                ) : (
                  <div className="text-white font-medium text-base bg-black/40 px-5 py-3.5 rounded-2xl border border-white/5">
                    {user?.name || 'Not provided'}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-white/40 text-sm font-medium">Email Address</label>
                <div className="flex items-center justify-between text-white font-medium text-base bg-black/40 px-5 py-3.5 rounded-2xl border border-white/5">
                  <span className="truncate mr-4">{user?.email || 'Not provided'}</span>
                  <Mail className="w-4 h-4 text-[#00EBD5] shrink-0" />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-white/40 text-sm font-medium">Phone Number</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Enter phone number"
                    className="text-white font-medium text-base bg-black/60 px-5 py-3.5 rounded-2xl border border-[#00EBD5]/40 focus:outline-none"
                  />
                ) : (
                  <div className="flex items-center justify-between text-white font-medium text-base bg-black/40 px-5 py-3.5 rounded-2xl border border-white/5">
                    <span>{phoneNumber || 'Not provided'}</span>
                    <Phone className="w-4 h-4 text-white/30" />
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-white/40 text-sm font-medium">Role</label>
                <div className="flex items-center gap-2 text-white font-medium text-base bg-black/40 px-5 py-3.5 rounded-2xl border border-white/5 capitalize">
                  <Shield className="w-4 h-4 text-[#00EBD5]" />
                  {user?.role}
                </div>
              </div>

              {isEditing && (
                <div className="md:col-span-2 flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      setName(user?.name || '');
                      setPhoneNumber(user?.phoneNumber || '');
                      setProfileImage(user?.profileImage || '');
                    }}
                    className="px-5 py-2.5 rounded-full bg-white/5 text-white/70 text-sm font-semibold flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" /> Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-6 py-2.5 rounded-full bg-[#00EBD5] text-black text-sm font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" /> {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              )}
            </form>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-[#0A0D14] border border-white/5 rounded-[24px] sm:rounded-[32px] p-5 sm:p-8 relative overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-3">
                <Key className="w-5 h-5 text-[#00EBD5]" />
                Security Settings
              </h3>
            </div>

            {pwMsg && (
              <div className={`mb-4 px-4 py-2.5 rounded-xl text-xs font-semibold ${
                pwMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
              }`}>
                {pwMsg.text}
              </div>
            )}

            {!showPasswordForm ? (
              <div className="flex items-center justify-between p-5 bg-black/40 rounded-2xl border border-white/5">
                <div>
                  <h4 className="text-white font-medium mb-1">Change Password</h4>
                  <p className="text-white/40 text-sm">Update your password to keep your account secure.</p>
                </div>
                <button
                  onClick={() => setShowPasswordForm(true)}
                  className="px-6 py-2.5 bg-white/5 hover:bg-[#00EBD5]/10 text-white hover:text-[#00EBD5] rounded-full font-medium transition-colors text-sm border border-white/10 hover:border-[#00EBD5]/30"
                >
                  Update
                </button>
              </div>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-4 bg-black/40 p-6 rounded-2xl border border-white/5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="bg-[#0A0D14] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00EBD5]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6)"
                    className="bg-[#0A0D14] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00EBD5]"
                  />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="bg-[#0A0D14] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00EBD5]"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowPasswordForm(false)}
                    className="px-5 py-2 rounded-full bg-white/5 text-white/70 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPw}
                    className="px-6 py-2 rounded-full bg-[#00EBD5] text-black text-xs font-bold disabled:opacity-50"
                  >
                    {savingPw ? 'Updating...' : 'Save Password'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      </div>

      <LogoutModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
}
