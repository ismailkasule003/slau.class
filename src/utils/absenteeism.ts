import { normalizeRegKey, type AttendanceRecord } from '../types/academic';

export interface StudentAbsenteeismSummary {
  totalSessions: number;
  attendedCount: number;
  lateCount: number;
  absentCount: number;
  attendanceRate: number | null;
  isHighAbsenteeism: boolean;
}

export type AlertDeliveryChannel = 'in_portal' | 'email' | 'both';

export function computeStudentAbsenteeism(
  attendance: AttendanceRecord[],
  studentUid?: string,
  regNumber?: string
): StudentAbsenteeismSummary {
  const normTargetReg = regNumber ? normalizeRegKey(regNumber) : '';
  const records = attendance.filter((a) => {
    if (studentUid && a.studentUid === studentUid) return true;
    if (normTargetReg && a.studentRegNumber && normalizeRegKey(a.studentRegNumber) === normTargetReg) {
      return true;
    }
    return false;
  });

  const totalSessions = records.length;
  const absentCount = records.filter((r) => r.status === 'absent').length;
  const lateCount = records.filter((r) => r.status === 'late').length;
  const attendedCount = totalSessions - absentCount;
  const attendanceRate =
    totalSessions > 0 ? Math.round((attendedCount / totalSessions) * 100) : null;

  const isHighAbsenteeism =
    absentCount >= 2 || (totalSessions > 0 && attendanceRate !== null && attendanceRate < 75);

  return {
    totalSessions,
    attendedCount,
    lateCount,
    absentCount,
    attendanceRate,
    isHighAbsenteeism,
  };
}
