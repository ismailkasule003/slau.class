import React, { useRef, useState } from 'react';
import { Bell, Camera, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Save, Shield, Trash2, X } from 'lucide-react';
import { formatAuthErrorMessage, useAcademic } from '../context/AcademicContext';
import { DEFAULT_STUDENT_PASSWORD } from '../firebase';
import { resizeAvatarImageFile, StudentAvatar } from './StudentAvatar';

export function PrivacySettingsModal({ onClose }: { onClose: () => void }) {
  const { currentUser, profile, privateSettings, updatePrivacyAndProfile, changeOwnPassword, pushToast } = useAcademic();

  const isStudent = profile?.role === 'student';
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const regNumber = profile?.regNumber || '';
  const [department, setDepartment] = useState(profile?.department || '');
  const [yearOfStudy, setYearOfStudy] = useState(profile?.yearOfStudy || 'Year 1');
  const [semester, setSemester] = useState(profile?.semester || '');
  const [shareDirectoryProfile, setShareDirectoryProfile] = useState(profile?.shareDirectoryProfile ?? true);
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl || '');
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [email, setEmail] = useState(privateSettings?.email || '');
  const [phone, setPhone] = useState(privateSettings?.phone || '');
  const [emailAlerts, setEmailAlerts] = useState(privateSettings?.emailAlerts ?? true);
  const [pushMaterials, setPushMaterials] = useState(privateSettings?.pushMaterials ?? true);
  const [pushAbsence, setPushAbsence] = useState(privateSettings?.pushAbsence ?? true);
  const [pushEvents, setPushEvents] = useState(privateSettings?.pushEvents ?? true);
  const [showInClassAnalytics, setShowInClassAnalytics] = useState(privateSettings?.showInClassAnalytics ?? true);
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Optional Password Update State (students may keep slau@2026 or update anytime)
  const hasPasswordProvider = Boolean(currentUser?.providerData?.some((p) => p.providerId === 'password'));
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwdFields, setShowPwdFields] = useState(false);
  const [updatingPwd, setUpdatingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');

  const requestBrowserPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      pushToast({ title: 'Browser Notice', message: 'Push notifications are not supported in this browser.', tone: 'warning' });
      return;
    }
    const perm = await Notification.requestPermission();
    pushToast({
      title: 'Push Permission',
      message: perm === 'granted' ? 'Real-time desktop/mobile push alerts enabled.' : 'Push alerts permission was dismissed.',
      tone: perm === 'granted' ? 'success' : 'info',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setSaving(true);
    try {
      await updatePrivacyAndProfile(
        isStudent
          ? {
              displayName,
              yearOfStudy,
              semester,
              photoUrl,
              shareDirectoryProfile,
            }
          : {
              displayName,
              regNumber,
              department,
              yearOfStudy,
              semester,
              photoUrl,
              shareDirectoryProfile,
            },
        { email, phone, emailAlerts, pushMaterials, pushAbsence, pushEvents, showInClassAnalytics }
      );
      onClose();
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to save profile settings.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordUpdate = async () => {
    setPwdError('');
    setPwdSuccess('');
    if (!currentPwd) {
      setPwdError(
        profile?.role === 'student'
          ? `Enter your current password (default: ${DEFAULT_STUDENT_PASSWORD}).`
          : 'Enter your current password.'
      );
      return;
    }
    if (newPwd.length < 6) {
      setPwdError('New password must be at least 6 characters long.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('New password and confirmation do not match.');
      return;
    }
    setUpdatingPwd(true);
    try {
      await changeOwnPassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdSuccess('Your portal password has been updated.');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setPwdError('Current password is incorrect.');
      } else {
        setPwdError(formatAuthErrorMessage(err));
      }
    } finally {
      setUpdatingPwd(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-slate-700 dark:text-slate-300" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Account, Privacy &amp; Notification Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Academic Identity */}
          <div className="space-y-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Academic Profile
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
              <div className="flex items-center gap-3 min-w-0">
                <StudentAvatar
                  name={displayName || profile?.displayName || 'Student'}
                  photoUrl={photoUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {displayName || profile?.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Small profile image displayed beside your name across the portal
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setProfileError('');
                    setPhotoBusy(true);
                    try {
                      const resized = await resizeAvatarImageFile(file);
                      setPhotoUrl(resized);
                    } catch (err) {
                      setProfileError(err instanceof Error ? err.message : 'Unable to load image.');
                    } finally {
                      setPhotoBusy(false);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{photoBusy ? 'Loading...' : photoUrl ? 'Change Photo' : 'Upload Photo'}</span>
                </button>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    aria-label="Remove profile photo"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              {isStudent && (
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    <Lock className="w-3 h-3 text-slate-400" />
                    <span>Registration Number</span>
                  </label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={regNumber}
                    className="w-full px-3 py-2 text-sm font-inter uppercase rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400 cursor-not-allowed"
                  />
                </div>
              )}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {isStudent && <Lock className="w-3 h-3 text-slate-400" />}
                  <span>{isStudent ? 'Assigned Programme' : 'Department'}</span>
                </label>
                {isStudent ? (
                  <div>
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={department}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400 cursor-not-allowed"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Managed by University Administration. Send an inquiry in Messages to request a change.
                    </p>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                )}
              </div>
              {profile?.role === 'student' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Year of Study</label>
                  <select
                    value={yearOfStudy}
                    onChange={(e) => setYearOfStudy(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Postgraduate'].map((yr) => (
                      <option key={yr} value={yr}>{yr}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Academic Term / Semester</label>
                <input
                  type="text"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Isolated Private Contact */}
          <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Lock className="w-3.5 h-3.5" />
              <span>Private Contact Details (Isolated from Public Directory)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Notification Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="personal@university.edu"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+256 700 000 000"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Privacy & Push Controls */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Privacy &amp; Real-Time Push Preferences
              </span>
              <button
                type="button"
                onClick={requestBrowserPush}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Enable Browser Push</span>
              </button>
            </div>

            <label className="flex items-start justify-between gap-4 p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Campus Directory Visibility</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Allow professors, teaching assistants, and peers to find you in the Messaging Portal.</div>
              </div>
              <input
                type="checkbox"
                checked={shareDirectoryProfile}
                onChange={(e) => setShareDirectoryProfile(e.target.checked)}
                className="mt-1 w-4 h-4 accent-slate-900 dark:accent-slate-100"
              />
            </label>

            <label className="flex items-start justify-between gap-4 p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Include in Course Performance Analytics</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Include your coursework and attendance metrics in faculty aggregate class analytics.</div>
              </div>
              <input
                type="checkbox"
                checked={showInClassAnalytics}
                onChange={(e) => setShowInClassAnalytics(e.target.checked)}
                className="mt-1 w-4 h-4 accent-slate-900 dark:accent-slate-100"
              />
            </label>

            <label className="flex items-start justify-between gap-4 p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Course Material Upload Push Alerts</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Receive real-time push notifications whenever a lecturer uploads new notes or slides.</div>
              </div>
              <input
                type="checkbox"
                checked={pushMaterials}
                onChange={(e) => setPushMaterials(e.target.checked)}
                className="mt-1 w-4 h-4 accent-slate-900 dark:accent-slate-100"
              />
            </label>

            <label className="flex items-start justify-between gap-4 p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Absence Alerts &amp; Missed-Class Email Summaries</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Receive immediate push notifications and automated catch-up summaries if marked absent.</div>
              </div>
              <input
                type="checkbox"
                checked={pushAbsence && emailAlerts}
                onChange={(e) => {
                  setPushAbsence(e.target.checked);
                  setEmailAlerts(e.target.checked);
                }}
                className="mt-1 w-4 h-4 accent-slate-900 dark:accent-slate-100"
              />
            </label>

            <label className="flex items-start justify-between gap-4 p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Campus Event Notifications</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Show real-time alerts for seminars, exam timetables, and university deadlines.</div>
              </div>
              <input
                type="checkbox"
                checked={pushEvents}
                onChange={(e) => setPushEvents(e.target.checked)}
                className="mt-1 w-4 h-4 accent-slate-900 dark:accent-slate-100"
              />
            </label>
          </div>

          {/* Optional Password Security Section */}
          <div className="space-y-3.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Portal Password (Optional)</span>
              </div>
              {hasPasswordProvider && (
                <button
                  type="button"
                  onClick={() => setShowPwdFields((s) => !s)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  {showPwdFields ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPwdFields ? 'Hide passwords' : 'Show passwords'}</span>
                </button>
              )}
            </div>

            {!hasPasswordProvider ? (
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-600 dark:text-slate-400">
                Signed in via Google Authentication. Your password is managed securely by your Google Account.
              </div>
            ) : (
              <div className="space-y-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {profile?.role === 'student'
                    ? `You may continue using your default password (${DEFAULT_STUDENT_PASSWORD}) or set a personal password below.`
                    : 'Optionally update your staff portal sign-in password below.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Current Password
                    </label>
                    <input
                      type={showPwdFields ? 'text' : 'password'}
                      value={currentPwd}
                      onChange={(e) => setCurrentPwd(e.target.value)}
                      placeholder={profile?.role === 'student' ? DEFAULT_STUDENT_PASSWORD : 'Current password'}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      New Password
                    </label>
                    <input
                      type={showPwdFields ? 'text' : 'password'}
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type={showPwdFields ? 'text' : 'password'}
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {pwdError && (
                  <p className="text-xs text-red-600 dark:text-red-400">{pwdError}</p>
                )}
                {pwdSuccess && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{pwdSuccess}</span>
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={updatingPwd}
                    onClick={() => void handlePasswordUpdate()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{updatingPwd ? 'Updating Password...' : 'Update Password'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {profileError && (
            <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3.5 py-2.5">
              {profileError}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
