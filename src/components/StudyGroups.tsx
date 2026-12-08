import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  LogOut,
  MapPin,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import {
  getTodayIsoDate,
  isSafeHttpUrl,
  type CourseUnit,
  type StudyGroup,
  type StudyGroupMeetingMode,
} from '../types/academic';

interface StudyGroupsProps {
  onSelectModules?: () => void;
}

export function StudyGroups({ onSelectModules }: StudyGroupsProps) {
  const {
    currentUser,
    courses,
    enrollments,
    studyGroups,
    createStudyGroup,
    joinStudyGroup,
    leaveStudyGroup,
    deleteStudyGroup,
  } = useAcademic();

  const enrolledCourses = useMemo<CourseUnit[]>(() => {
    const activeEnrIds = new Set(
      enrollments.filter((e) => e.status === 'enrolled').map((e) => e.courseId)
    );
    return courses.filter((c) => activeEnrIds.has(c.id));
  }, [enrollments, courses]);

  const enrolledCourseIdSet = useMemo(
    () => new Set(enrolledCourses.map((c) => c.id)),
    [enrolledCourses]
  );

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [sessionDate, setSessionDate] = useState(() => getTodayIsoDate());
  const [sessionTime, setSessionTime] = useState('16:00 - 17:30');
  const [meetingMode, setMeetingMode] = useState<StudyGroupMeetingMode>('online');
  const [meetingLink, setMeetingLink] = useState('');
  const [location, setLocation] = useState('Online Breakout Room');
  const [maxMembers, setMaxMembers] = useState(6);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [viewFilter, setViewFilter] = useState<'all' | 'joined' | 'open'>('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyGroupId, setBusyGroupId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedCourseId && enrolledCourses.length > 0) {
      setSelectedCourseId(enrolledCourses[0].id);
    }
  }, [enrolledCourses, selectedCourseId]);

  const enrolledStudyGroups = useMemo(() => {
    return studyGroups
      .filter((g) => enrolledCourseIdSet.has(g.courseId))
      .sort((a, b) => {
        const dDiff = a.sessionDate.localeCompare(b.sessionDate);
        if (dDiff !== 0) return dDiff;
        return a.sessionTime.localeCompare(b.sessionTime);
      });
  }, [studyGroups, enrolledCourseIdSet]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrolledStudyGroups.filter((g) => {
      if (courseFilter !== 'all' && g.courseId !== courseFilter) return false;
      const isMember = Boolean(currentUser?.uid && g.memberUids.includes(currentUser.uid));
      const hasOpenSpot = g.status === 'open' && g.memberUids.length < g.maxMembers;
      if (viewFilter === 'joined' && !isMember) return false;
      if (viewFilter === 'open' && !hasOpenSpot) return false;
      if (q) {
        const haystack = `${g.courseCode} ${g.courseTitle} ${g.topic} ${g.description || ''} ${g.creatorName} ${g.location || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [enrolledStudyGroups, courseFilter, viewFilter, searchQuery, currentUser?.uid]);

  const joinedCount = useMemo(
    () =>
      enrolledStudyGroups.filter((g) =>
        Boolean(currentUser?.uid && g.memberUids.includes(currentUser.uid))
      ).length,
    [enrolledStudyGroups, currentUser?.uid]
  );

  const handleModeChange = (nextMode: StudyGroupMeetingMode) => {
    setMeetingMode(nextMode);
    if (nextMode === 'online' && (!location || location === 'Campus Library Study Room')) {
      setLocation('Online Breakout Room');
    } else if (nextMode === 'in_person' && (!location || location === 'Online Breakout Room')) {
      setLocation('Campus Library Study Room');
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const targetCourse = enrolledCourses.find((c) => c.id === selectedCourseId);
    if (!targetCourse) {
      setFormError('Select one of your currently enrolled modules.');
      return;
    }
    if (topic.trim().length < 2) {
      setFormError('Enter a study session topic (at least 2 characters).');
      return;
    }
    if (!sessionDate || !sessionTime.trim()) {
      setFormError('Specify the breakout session date and time.');
      return;
    }
    const cleanLink = meetingLink.trim();
    if (cleanLink && !isSafeHttpUrl(cleanLink)) {
      setFormError('Breakout meeting URL must start with https:// or http://.');
      return;
    }

    setSaving(true);
    try {
      await createStudyGroup({
        course: targetCourse,
        topic: topic.trim(),
        description: description.trim() || undefined,
        sessionDate,
        sessionTime: sessionTime.trim(),
        meetingMode,
        meetingLink: meetingMode === 'online' ? cleanLink : undefined,
        location: location.trim() || undefined,
        maxMembers,
      });
      setTopic('');
      setDescription('');
      setMeetingLink('');
      setShowCreateForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleJoin = async (group: StudyGroup) => {
    setBusyGroupId(group.id);
    try {
      await joinStudyGroup(group);
    } finally {
      setBusyGroupId(null);
    }
  };

  const handleLeave = async (group: StudyGroup) => {
    setBusyGroupId(group.id);
    try {
      await leaveStudyGroup(group);
    } finally {
      setBusyGroupId(null);
    }
  };

  const handleDelete = async (groupId: string) => {
    setBusyGroupId(groupId);
    try {
      await deleteStudyGroup(groupId);
    } finally {
      setBusyGroupId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Collaborative Study Groups
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Join peer-led breakout sessions or host a new study group for modules you are currently enrolled in.
            </p>
          </div>

          {enrolledCourses.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setShowCreateForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {showCreateForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showCreateForm ? 'Close Form' : 'New Breakout Session'}</span>
            </button>
          )}
        </div>

        {enrolledCourses.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4 space-y-2.5">
            <Users className="w-7 h-7 text-slate-400 mx-auto" />
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Enroll in Semester Modules to Unlock Study Groups
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Collaborative breakout sessions are scoped to your currently enrolled modules so you study directly with classmates in your units.
            </p>
            {onSelectModules && (
              <button
                type="button"
                onClick={onSelectModules}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Select Course &amp; Modules</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {showCreateForm && (
              <form
                onSubmit={handleCreateSubmit}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Create Module Breakout Session
                  </h3>
                  <span className="text-[11px] font-inter text-slate-500 dark:text-slate-400">
                    Visible to peers in selected module
                  </span>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300"
                  >
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Enrolled Module
                    </label>
                    <select
                      value={selectedCourseId}
                      onChange={(e) => setSelectedCourseId(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {enrolledCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Breakout Topic
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={160}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g. Week 4 Past Paper & Lab Walkthrough"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Session Date
                    </label>
                    <input
                      type="date"
                      required
                      value={sessionDate}
                      onChange={(e) => setSessionDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-inter tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Time Window
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={sessionTime}
                      onChange={(e) => setSessionTime(e.target.value)}
                      placeholder="16:00 - 17:30"
                      className="w-full px-3 py-2 text-xs font-inter tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Format
                    </label>
                    <div className="grid grid-cols-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => handleModeChange('online')}
                        className={`py-1.5 rounded-md font-medium transition-colors ${
                          meetingMode === 'online'
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Online
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModeChange('in_person')}
                        className={`py-1.5 rounded-md font-medium transition-colors ${
                          meetingMode === 'in_person'
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        In-Person
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Max Members
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={20}
                      value={maxMembers}
                      onChange={(e) => setMaxMembers(Math.max(2, Math.min(20, Number(e.target.value) || 2)))}
                      className="w-full px-3 py-2 text-xs font-inter tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {meetingMode === 'online' ? 'Breakout Room Label' : 'Campus Room / Venue'}
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder={meetingMode === 'online' ? 'Zoom Breakout Room A' : 'Main Library Discussion Room 2'}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>

                  {meetingMode === 'online' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Breakout Video Link <span className="text-slate-400 font-normal">(Optional)</span>
                      </label>
                      <input
                        type="url"
                        maxLength={500}
                        value={meetingLink}
                        onChange={(e) => setMeetingLink(e.target.value)}
                        placeholder="https://zoom.us/j/..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Session Agenda &amp; Prep Notes <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What chapters, problem sets, or coursework questions will this group cover?"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{saving ? 'Creating...' : 'Create Study Group'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Filter Toolbar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 self-start">
                {(
                  [
                    { id: 'all', label: `All Module Sessions (${enrolledStudyGroups.length})` },
                    { id: 'joined', label: `My Sessions (${joinedCount})` },
                    { id: 'open', label: 'Open Spots' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      viewFilter === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  aria-label="Filter study groups by enrolled module"
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="all">All Enrolled Modules</option>
                  {enrolledCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search topic or host..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 w-52"
                  />
                </div>
              </div>
            </div>

            {filteredGroups.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4 space-y-2">
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No Study Groups Match This View
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Start the first collaborative breakout session for one of your enrolled modules so classmates can join.
                </p>
                {!showCreateForm && (
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create First Breakout Session</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredGroups.map((group) => {
                  const isCreator = Boolean(currentUser?.uid && group.creatorUid === currentUser.uid);
                  const isMember = Boolean(currentUser?.uid && group.memberUids.includes(currentUser.uid));
                  const memberCount = group.memberUids.length;
                  const isFull = memberCount >= group.maxMembers || group.status === 'full';
                  const hasValidLink = isSafeHttpUrl(group.meetingLink || '');
                  const capacityPct = Math.min(100, Math.round((memberCount / Math.max(1, group.maxMembers)) * 100));
                  const isBusy = busyGroupId === group.id;

                  return (
                    <article
                      key={group.id}
                      className={`rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-4 bg-white dark:bg-slate-900 ${
                        isMember
                          ? 'border-emerald-300 dark:border-emerald-800/80'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5 font-inter tabular-nums text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {group.courseCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{group.meetingMode === 'online' ? 'Online Breakout' : 'In-Person'}</span>
                            <span aria-hidden="true">·</span>
                            <span>Hosted by {group.creatorName}</span>
                          </div>

                          <span
                            className={`font-semibold ${
                              isMember
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : isFull
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {isCreator
                              ? 'Organizer'
                              : isMember
                                ? 'Joined'
                                : isFull
                                  ? 'Full'
                                  : 'Open'}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                            {group.topic}
                          </h3>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {group.courseTitle}
                          </div>
                        </div>

                        {group.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {group.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 pt-1">
                          <span className="inline-flex items-center gap-1.5 font-inter tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span>{group.sessionDate}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-inter tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{group.sessionTime}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            {group.meetingMode === 'online' ? (
                              <Video className="w-3.5 h-3.5 text-slate-400" />
                            ) : (
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            <span>{group.location || (group.meetingMode === 'online' ? 'Online Breakout Room' : 'Campus Study Room')}</span>
                          </span>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-inter tabular-nums">
                            <span className="text-slate-600 dark:text-slate-400">
                              Participants ({memberCount}/{group.maxMembers})
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 truncate max-w-[230px]">
                              {group.memberNames.join(' · ')}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                isFull
                                  ? 'bg-amber-500'
                                  : isMember
                                    ? 'bg-emerald-600 dark:bg-emerald-500'
                                    : 'bg-[#9E0B1E]'
                              }`}
                              style={{ width: `${capacityPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {isMember && hasValidLink ? (
                          <a
                            href={group.meetingLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white transition-colors whitespace-nowrap"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>Open Breakout Link</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : isMember ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Spot Confirmed</span>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {isFull ? 'Session at full capacity' : 'Open to enrolled module peers'}
                          </span>
                        )}

                        <div className="flex items-center gap-2 shrink-0">
                          {isCreator ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(group.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 hover:bg-red-50/70 dark:hover:bg-red-950/30 disabled:opacity-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Closing...' : 'Close Session'}</span>
                            </button>
                          ) : isMember ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleLeave(group)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Leaving...' : 'Leave'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy || isFull}
                              onClick={() => void handleJoin(group)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Joining...' : isFull ? 'Full' : 'Join Session'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
