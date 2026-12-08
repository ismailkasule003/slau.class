import { jsPDF } from 'jspdf';
import type {
  Assessment,
  AttendanceRecord,
  Enrollment,
  GradeRecord,
  InstitutionConfig,
  UserProfile,
} from '../types/academic';

async function loadImageAsPngDataUrl(
  src: string
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 120;
        const h = img.naturalHeight || img.height || 120;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve({ dataUrl: canvas.toDataURL('image/png'), width: w, height: h });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportAnswerSheetPdf(params: {
  institution: InstitutionConfig;
  assessment: Assessment;
  profile: UserProfile;
  yearOfStudy: string;
  semester: string;
  answerText?: string;
}) {
  const { institution, assessment, profile, yearOfStudy, semester, answerText } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  let y = 36;

  // University Crest Logo & Name Header (aspect-ratio safe for wide banners or square crests)
  const logoInfo = await loadImageAsPngDataUrl(institution.logoUrl);
  if (logoInfo) {
    try {
      const ratio = logoInfo.width / Math.max(1, logoInfo.height);
      const drawH = ratio > 2 ? 38 : 48;
      const drawW = Math.min(pageWidth - margin * 2, drawH * ratio);
      doc.addImage(logoInfo.dataUrl, 'PNG', margin, y, drawW, drawH);
      y += drawH + 10;
    } catch {
      // Proceed cleanly without logo if image format unsupported
    }
  }

  if (!logoInfo) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(158, 11, 30);
    doc.text('University Academic Portal', margin, y + 10);
    y += 16;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `OFFICIAL ${assessment.type.toUpperCase()} ANSWER SHEET · ${assessment.courseCode} — ${assessment.courseTitle}`,
    margin,
    y + 10
  );
  doc.text(
    `Assessment: ${assessment.title} · Due: ${assessment.dueDate} · Max Score: ${assessment.maxScore}`,
    margin,
    y + 24
  );

  y += 38;
  doc.setDrawColor(158, 11, 30);
  doc.setLineWidth(1.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;

  // Boxed Candidate Identification Block (Student Name, Reg Number, Year of Study, Semester)
  const boxWidth = pageWidth - margin * 2;
  const boxHeight = 76;
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, boxWidth, boxHeight, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text("STUDENT'S NAME", margin + 12, y + 18);
  doc.text('REGISTRATION NUMBER', margin + boxWidth / 2 + 10, y + 18);
  doc.text('YEAR OF STUDY', margin + 12, y + 50);
  doc.text('SEMESTER', margin + boxWidth / 2 + 10, y + 50);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(profile.displayName || '______________________________', margin + 12, y + 32);
  doc.text(profile.regNumber || '______________________________', margin + boxWidth / 2 + 10, y + 32);
  doc.text(yearOfStudy || profile.yearOfStudy || '_____________________', margin + 12, y + 64);
  doc.text(semester || profile.semester || institution.academicTerm || '_____________________', margin + boxWidth / 2 + 10, y + 64);

  y += boxHeight + 20;

  // Assessment Instructions / Prompt
  if (assessment.description && assessment.description.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Questions & Instructions', margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const wrappedDesc = doc.splitTextToSize(assessment.description.trim(), boxWidth);
    for (const line of wrappedDesc) {
      if (y > pageHeight - 70) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, margin, y);
      y += 13;
    }
    y += 12;
  }

  // Answer Sheet Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Candidate Written Responses', margin, y);
  y += 14;

  const trimmedAns = (answerText || '').trim();
  if (trimmedAns) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const wrappedAns = doc.splitTextToSize(trimmedAns, boxWidth);
    for (const line of wrappedAns) {
      if (y > pageHeight - 54) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, margin, y);
      y += 15;
    }
  } else {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.6);
    while (y < pageHeight - 64) {
      doc.line(margin, y + 18, pageWidth - margin, y + 18);
      y += 24;
    }
  }

  // Footer
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Approved Answer Sheet · ${assessment.courseCode} · ${profile.regNumber || profile.displayName}`,
    margin,
    pageHeight - 28
  );

  const safeCourse = assessment.courseCode.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeReg = (profile.regNumber || profile.displayName || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Answer_Sheet_${safeCourse}_${safeReg}.pdf`);
}

export function exportStudentAcademicPdf(params: {
  institution: InstitutionConfig;
  profile: UserProfile;
  enrollments: Enrollment[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
}) {
  const { institution, profile, enrollments, grades, attendance } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 48;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(158, 11, 30);
  doc.text('Official Student Academic Report', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Official Student Academic & Attendance Report · ${institution.academicTerm}`, margin, y);
  y += 14;

  doc.setDrawColor(158, 11, 30);
  doc.setLineWidth(1.2);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  // Student Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Student Academic Profile', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(`Name: ${profile.displayName}`, margin, y);
  doc.text(`Registration No: ${profile.regNumber || 'Unassigned'}`, pageWidth / 2, y);
  y += 15;
  doc.text(`Department: ${profile.department || 'General Studies'}`, margin, y);
  doc.text(`Semester: ${profile.semester || institution.academicTerm}`, pageWidth / 2, y);
  y += 15;
  doc.text(`Year of Study: ${profile.yearOfStudy || 'Year 1'}`, margin, y);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-US', { dateStyle: 'medium' })}`, pageWidth / 2, y);
  y += 24;

  // Attendance Summary Metrics
  const totalSessions = attendance.length;
  const attendedCount = attendance.filter((a) => a.status === 'present' || a.status === 'late' || a.status === 'excused').length;
  const attendanceRate = totalSessions > 0 ? Math.round((attendedCount / totalSessions) * 100) : 0;

  const avgGrade =
    grades.length > 0
      ? Math.round(grades.reduce((acc, g) => acc + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0) / grades.length)
      : 0;

  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, pageWidth - margin * 2, 42, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Enrolled Units: ${enrollments.filter((e) => e.status === 'enrolled').length}`, margin + 12, y + 25);
  doc.text(`Overall Attendance: ${totalSessions > 0 ? `${attendanceRate}% (${attendedCount}/${totalSessions})` : 'No sessions yet'}`, margin + 150, y + 25);
  doc.text(`Average Score: ${grades.length > 0 ? `${avgGrade}%` : 'Pending'}`, pageWidth - margin - 135, y + 25);
  y += 62;

  const ensureSpace = (needed: number) => {
    if (y + needed > doc.internal.pageSize.getHeight() - 50) {
      doc.addPage();
      y = 48;
    }
  };

  // Registered Course Units
  ensureSpace(60);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Registered Semester Course Units', margin, y);
  y += 14;

  const activeEnrollments = enrollments.filter((e) => e.status === 'enrolled');
  if (activeEnrollments.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No semester course units have been registered yet.', margin, y + 6);
    y += 26;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('Code', margin, y + 10);
    doc.text('Course Unit Title', margin + 68, y + 10);
    doc.text('Credits', margin + 280, y + 10);
    doc.text('Schedule', margin + 335, y + 10);
    doc.text('Lecturer', margin + 435, y + 10);
    y += 16;
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    for (const item of activeEnrollments) {
      ensureSpace(22);
      doc.text(item.courseCode.slice(0, 12), margin, y);
      doc.text(item.courseTitle.slice(0, 38), margin + 68, y);
      doc.text(String(item.credits), margin + 280, y);
      doc.text(`${item.scheduleDay.slice(0, 3)} ${item.scheduleTime}`.slice(0, 18), margin + 335, y);
      doc.text(item.lecturerName.slice(0, 18), margin + 435, y);
      y += 16;
    }
    y += 14;
  }

  // Assessments & Grades
  ensureSpace(60);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Coursework, Exams & Participation Grades', margin, y);
  y += 14;

  if (grades.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No graded assessments recorded yet.', margin, y + 6);
    y += 26;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('Course', margin, y + 10);
    doc.text('Assessment', margin + 68, y + 10);
    doc.text('Type', margin + 245, y + 10);
    doc.text('Score', margin + 320, y + 10);
    doc.text('Partic.', margin + 395, y + 10);
    doc.text('Remarks', margin + 445, y + 10);
    y += 16;
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    for (const g of grades) {
      ensureSpace(22);
      const pct = g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0;
      doc.text(g.courseCode.slice(0, 12), margin, y);
      doc.text(g.assessmentTitle.slice(0, 30), margin + 68, y);
      doc.text(g.assessmentType, margin + 245, y);
      doc.text(`${g.score}/${g.maxScore} (${pct}%)`, margin + 320, y);
      doc.text(`${g.participationScore}%`, margin + 395, y);
      doc.text((g.remarks || '-').slice(0, 18), margin + 445, y);
      y += 16;
    }
    y += 14;
  }

  // Weekly Attendance Breakdown
  ensureSpace(60);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Weekly Attendance Log', margin, y);
  y += 14;

  if (attendance.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No session attendance records logged yet.', margin, y + 6);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('Week', margin, y + 10);
    doc.text('Date', margin + 52, y + 10);
    doc.text('Course', margin + 135, y + 10);
    doc.text('Status', margin + 225, y + 10);
    doc.text('Participation', margin + 305, y + 10);
    doc.text('Notes', margin + 390, y + 10);
    y += 16;
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    for (const a of attendance) {
      ensureSpace(22);
      doc.text(`Wk ${a.weekNumber}`, margin, y);
      doc.text(a.sessionDate.slice(0, 14), margin + 52, y);
      doc.text(a.courseCode.slice(0, 14), margin + 135, y);
      doc.text(a.status.toUpperCase(), margin + 225, y);
      doc.text(`${a.participationPoints} pts`, margin + 305, y);
      doc.text((a.notes || '-').slice(0, 26), margin + 390, y);
      y += 16;
    }
  }

  const safeReg = (profile.regNumber || profile.displayName || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Academic_Report_${safeReg}.pdf`);
}
