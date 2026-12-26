import { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { LayoutDashboard, Building2, Users, ClipboardList, BarChart2, Shield, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function SuperAdminLayout() {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { name: 'Dashboard', path: '/super-admin/dashboard', icon: <LayoutDashboard size={20} /> },
    { name: 'Rezulters', path: '/super-admin/rezulters', icon: <Building2 size={20} /> },
    { name: 'Candidates', path: '/super-admin/candidates', icon: <Users size={20} /> },
    { name: 'Assessments', path: '/super-admin/assessments', icon: <ClipboardList size={20} /> },
    { name: 'Reports', path: '/super-admin/reports', icon: <BarChart2 size={20} /> },
  ];

  const renderSidebarContent = (onNavigate?: () => void) => (
    <>
      <div>
        <div className="p-8 pb-10 flex items-center justify-between">
          <div className="flex items-center">
            <img src="/rezult_logo.png" alt="Rezult" className="w-8 h-8 object-contain" />
            <span className="font-orbitron font-bold tracking-[0.2em] text-2xl uppercase">EZULT</span>
          </div>
          {onNavigate && (
            <button onClick={onNavigate} className="md:hidden text-gray-400 hover:text-white p-1">
              <X size={20} />
            </button>
          )}
        </div>

        <nav className="px-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 ${
                  isActive
                    ? 'bg-[#1C2331] text-white font-semibold'
                    : 'text-gray-400 hover:text-white hover:bg-white/5 font-medium'
                }`
              }
            >
              {item.icon}
              <span className="text-[15px]">{item.name}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="p-4 mb-4 border-t border-white/5 mt-auto">
        <NavLink
          to="/super-admin/profile"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center justify-between px-3 py-2 rounded-xl transition-all ${
              isActive ? 'bg-[#1C2331] border border-white/10' : 'hover:bg-white/5 border border-transparent'
            }`
          }
        >
          <div className="flex items-center gap-3 min-w-0">
            {user?.profileImage ? (
              <img src={user.profileImage} alt={user.name} className="w-8 h-8 rounded-full object-cover shrink-0" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#1C2331] flex items-center justify-center text-gray-300 shrink-0">
                <Shield size={16} className="text-[#60A5FA]" />
              </div>
            )}
            <span className="text-gray-300 font-medium text-[15px] truncate">{user?.name || 'Super Admin'}</span>
          </div>
        </NavLink>
      </div>
    </>
  );

  return (
    <div className="flex flex-col md:flex-row h-screen bg-[#0A0D10] text-white overflow-hidden font-sans">
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-[#050505] border-b border-white/5 shrink-0">
        <div className="flex items-center gap-1.5">
          <img src="/rezult_logo.png" alt="Rezult" className="w-6 h-6 object-contain" />
          <span className="font-orbitron font-bold tracking-[0.2em] text-lg uppercase">EZULT</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="p-2 rounded-lg text-gray-300 hover:bg-white/5"
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="w-64 bg-[#050505] border-r border-white/10 flex flex-col justify-between h-full">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </div>
          <div className="flex-1 bg-black/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="w-64 bg-[#050505] border-r border-white/5 flex-col justify-between hidden md:flex shrink-0">
        {renderSidebarContent()}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 h-full overflow-y-auto bg-[#0A0D10]">
        <Outlet />
      </main>
    </div>
  );
}
