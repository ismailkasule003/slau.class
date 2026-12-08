import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Send, UserCheck } from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { formatSafeDate } from '../types/academic';

export interface CourseInquiryPrefill {
  subject: string;
  body: string;
  nonce: number;
}

export function MessagingPortal({
  initialInquiry,
  onConsumeInquiry,
}: {
  initialInquiry?: CourseInquiryPrefill | null;
  onConsumeInquiry?: () => void;
}) {
  const { currentUser, profile, directoryUsers, courses, messages, sendDirectMessage, markMessageRead } = useAcademic();
  const [selectedPeerUid, setSelectedPeerUid] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'faculty' | 'student'>('all');
  const [subject, setSubject] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const appliedInquiryNonceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!initialInquiry || appliedInquiryNonceRef.current === initialInquiry.nonce) return;
    appliedInquiryNonceRef.current = initialInquiry.nonce;
    setRoleFilter('faculty');
    setSubject(initialInquiry.subject);
    setBody(initialInquiry.body);
    setCourseCode('');
    const adminOrFaculty =
      directoryUsers.find((u) => u.uid !== currentUser?.uid && u.role === 'admin') ||
      directoryUsers.find((u) => u.uid !== currentUser?.uid && u.role === 'faculty');
    if (adminOrFaculty) {
      setSelectedPeerUid(adminOrFaculty.uid);
    }
    onConsumeInquiry?.();
  }, [initialInquiry, directoryUsers, currentUser?.uid, onConsumeInquiry]);

  const peers = useMemo(() => {
    const others = directoryUsers.filter(
      (u) => u.uid !== currentUser?.uid && u.accountStatus !== 'deactivated'
    );
    if (roleFilter === 'faculty') {
      return others.filter((u) => u.role === 'faculty' || u.role === 'admin');
    }
    if (roleFilter === 'student') {
      return others.filter((u) => u.role === 'student');
    }
    return others;
  }, [directoryUsers, currentUser?.uid, roleFilter]);

  const activePeer = useMemo(
    () => peers.find((p) => p.uid === selectedPeerUid) || directoryUsers.find((p) => p.uid === selectedPeerUid) || null,
    [peers, directoryUsers, selectedPeerUid]
  );

  const threadMessages = useMemo(() => {
    if (!selectedPeerUid || !currentUser) return [];
    return messages
      .filter((m) => m.participantUids.includes(selectedPeerUid) && m.participantUids.includes(currentUser.uid))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
        return ta - tb;
      });
  }, [messages, selectedPeerUid, currentUser]);

  const handleSelectPeer = (uid: string) => {
    setSelectedPeerUid(uid);
    if (!currentUser) return;
    const unread = messages.filter(
      (m) => m.recipientUid === currentUser.uid && m.senderUid === uid && !m.read
    );
    unread.forEach((m) => {
      void markMessageRead(m.id);
    });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer || !body.trim()) return;
    setSending(true);
    try {
      await sendDirectMessage({
        recipientUid: activePeer.uid,
        recipientName: activePeer.displayName,
        courseCode: courseCode.trim(),
        subject: subject.trim() || (courseCode ? `${courseCode} Inquiry` : 'Academic Message'),
        body: body.trim(),
      });
      setBody('');
      setSubject('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Contacts Directory */}
      <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col max-h-[600px]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Academic Directory</h3>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px]">
            {(['all', 'faculty', 'student'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRoleFilter(tab)}
                className={`px-2 py-1 rounded-md capitalize transition-colors ${
                  roleFilter === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {peers.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No directory contacts available yet. Users appear here once signed in with directory visibility enabled.
            </div>
          ) : (
            peers.map((peer) => {
              const unreadCount = messages.filter(
                (m) => m.senderUid === peer.uid && m.recipientUid === currentUser?.uid && !m.read
              ).length;
              const isSelected = peer.uid === selectedPeerUid;
              return (
                <button
                  key={peer.uid}
                  type="button"
                  onClick={() => handleSelectPeer(peer.uid)}
                  className={`w-full text-left py-3 px-2.5 rounded-lg transition-colors flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-slate-100 dark:bg-slate-800'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {peer.displayName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {peer.role === 'student'
                        ? `Student${peer.regNumber ? ` · ${peer.regNumber}` : ''}`
                        : `${peer.role === 'admin' ? 'Administrator' : 'Lecturer / TA'} · ${peer.department || 'Faculty'}`}
                    </div>
                  </div>
                  {unreadCount > 0 && (
                    <span className="text-xs font-inter tabular-nums font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                      {unreadCount} new
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Conversation Thread */}
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col min-h-[460px] max-h-[600px]">
        {!activePeer ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
            <MessageSquare className="w-8 h-8 text-slate-400 mb-3" />
            <div className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
              Secure Academic Messaging Portal
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
              Select a professor, teaching assistant, or student from the directory to start a private conversation.
            </p>
          </div>
        ) : (
          <>
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-slate-500" />
                  <span>{activePeer.displayName}</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {activePeer.role === 'student' ? 'Student' : 'Faculty / Teaching Staff'} · {activePeer.department || 'University'}
                </div>
              </div>
              <div className="text-xs text-slate-400 dark:text-slate-500">
                Signed in as {profile?.displayName}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {threadMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-10">
                  No messages yet. Send the first message below.
                </div>
              ) : (
                threadMessages.map((msg) => {
                  const isMine = msg.senderUid === currentUser?.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[75%] rounded-xl px-4 py-2.5 text-sm border ${
                          isMine
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                            : 'bg-slate-50 text-slate-900 border-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-semibold opacity-80 mb-0.5">
                          {msg.subject}
                          {msg.courseCode ? ` · ${msg.courseCode}` : ''}
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 px-1">
                        {msg.senderName} · {formatSafeDate(msg.createdAt) || 'Just now'}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleSend} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject (e.g., Lab 2 Question)"
                  className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <select
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">General / No Course</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={`Message ${activePeer.displayName}...`}
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 disabled:opacity-50 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
