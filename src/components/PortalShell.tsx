import React, { useState } from 'react';
import {
  Bell,
  Building2,
  CheckCheck,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { useTheme } from '../context/ThemeContext';
import { PrivacySettingsModal } from './PrivacySettingsModal';
import { StudentAvatar } from './StudentAvatar';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export function PortalShell({
  navItems,
  activeTab,
  onTabChange,
  headerActions,
  children,
}: {
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const {
    institution,
    profile,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    toasts,
    dismissToast,
    logout,
  } = useAcademic();
  const { theme, toggleTheme } = useTheme();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const unreadNotifications = notifications.filter((n) => !n.read);
  const activeLabel = navItems.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2">
          <div className="w-full h-12 overflow-hidden flex items-center justify-start">
            {institution.logoUrl ? (
              <img
                src={institution.logoUrl}
                alt="University Logo"
                referrerPolicy="no-referrer"
                className="max-h-full w-auto max-w-full object-contain dark:brightness-110 hover:opacity-80 transition-opacity"
              />
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-5 h-5 text-[#9E0B1E] shrink-0" />
              </div>
            )}
          </div>
          <div className="min-w-0 px-0.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {institution.academicTerm}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slau-gradient text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="text-xs font-inter tabular-nums px-1.5 py-0.5 rounded bg-[#9E0B1E] text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="px-1.5 flex items-center gap-2.5 min-w-0">
            {profile?.displayName && (
              <StudentAvatar name={profile.displayName} photoUrl={profile.photoUrl} size="sm" />
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {profile?.displayName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {profile?.role === 'student'
                  ? `Student · ${profile.regNumber || 'No Reg No'}`
                  : profile?.role === 'admin'
                    ? 'University Administrator'
                    : 'Faculty Lecturer'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Privacy</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 lg:hidden min-w-0">
              <div className="h-8 overflow-hidden shrink-0 flex items-center">
                {institution.logoUrl && (
                  <img
                    src={institution.logoUrl}
                    alt="University Logo"
                    referrerPolicy="no-referrer"
                    className="h-full w-auto max-w-[130px] object-contain dark:brightness-110 hover:opacity-80 transition-opacity"
                  />
                )}
              </div>
              {profile?.displayName && profile?.role !== 'student' && (
                <span className="font-display font-bold text-sm truncate text-slate-900 dark:text-white">
                  {profile.displayName}
                </span>
              )}
            </div>
            <div className="hidden lg:flex items-center gap-2 text-sm">
              <span className="text-slate-400 dark:text-slate-500">
                {profile?.role === 'student' ? 'Student' : 'Faculty & Admin'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-slate-900 dark:text-white">{activeLabel}</span>
              {profile?.displayName && profile?.role !== 'student' && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[260px]">
                    {profile.displayName}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-inter font-bold flex items-center justify-center">
                    {unreadNotifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Real-Time Notifications ({unreadNotifications.length} unread)
                    </span>
                    {unreadNotifications.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="inline-flex items-center gap-1 text-xs text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark all read</span>
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        No push notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 15).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => void markNotificationRead(n.id)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                            n.read ? 'opacity-65' : 'bg-blue-50/40 dark:bg-blue-950/20'
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {n.title}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {n.message}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Institutional Contact Footer */}
        <footer className="bg-slau-gradient text-white mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="font-semibold">
              Kawempe, Kampala, Uganda (Next to Kabaka&apos;s Lake)
            </div>
            <div className="text-white/90 font-inter tabular-nums">
              +256 756 949 551 · +256 751 820 151 · info@slau.ac.ug · www.slau.ac.ug
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 overflow-hidden shrink-0 flex items-center">
                  {institution.logoUrl ? (
                    <img
                      src={institution.logoUrl}
                      alt="University Logo"
                      referrerPolicy="no-referrer"
                      className="h-full w-auto max-w-[190px] object-contain dark:brightness-110 hover:opacity-80 transition-opacity"
                    />
                  ) : (
                    <Building2 className="w-5 h-5 text-[#9E0B1E]" />
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const isActive = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onTabChange(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      isActive
                        ? 'bg-slau-gradient text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="text-xs font-inter px-1.5 py-0.5 rounded bg-[#9E0B1E] text-white">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {profile?.displayName && (
                  <StudentAvatar name={profile.displayName} photoUrl={profile.photoUrl} size="sm" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{profile?.displayName}</div>
                  <div className="text-xs text-slate-500 truncate">{profile?.regNumber || profile?.role}</div>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setPrivacyOpen(true);
                  }}
                  className="flex-1 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Privacy Settings
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Push Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 shadow-lg flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">{t.title}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{t.message}</div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {privacyOpen && <PrivacySettingsModal onClose={() => setPrivacyOpen(false)} />}
    </div>
  );
}
