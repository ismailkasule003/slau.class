import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import {
  ALL_PROGRAMMES,
  findProgrammeForReg,
  isValidStudentRegNumber,
  normalizeStudentRegNumber,
  UNIVERSITY_FACULTIES,
} from '../types/academic';

export function RegNumberBindingModal() {
  const { profile, institution, bindStudentRegNumber } = useAcademic();
  const [regNumber, setRegNumber] = useState('');
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [department, setDepartment] = useState(profile?.department || ALL_PROGRAMMES[0].name);
  const [yearOfStudy, setYearOfStudy] = useState(profile?.yearOfStudy || 'Year 1');
  const [semester, setSemester] = useState(institution.academicTerm || 'Fall Semester 2026');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalizedReg = normalizeStudentRegNumber(regNumber);
    if (!isValidStudentRegNumber(normalizedReg)) {
      setError('Registration number must start with your faculty programme code followed by "/" (e.g., BAIT/..., BBA/..., BAED/...).');
      return;
    }
    setSaving(true);
    try {
      await bindStudentRegNumber(normalizedReg, displayName, department, semester, yearOfStudy);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save registration number.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex items-center gap-2.5 mb-2">
          <GraduationCap className="w-5 h-5 text-slate-900 dark:text-white" />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Link Student Registration Number
          </h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 mb-5">
          Enter your official registration number so the system can sync your assigned semester course units and timetable.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Registration Number
            </label>
            <input
              type="text"
              required
              value={regNumber}
              onChange={(e) => {
                const val = e.target.value;
                setRegNumber(val);
                const matchedProg = findProgrammeForReg(val);
                if (matchedProg) {
                  setDepartment(matchedProg.name);
                }
              }}
              placeholder="e.g. BAIT/..., BBA/..., BAED/..."
              className="w-full px-3.5 py-2.5 text-sm font-inter uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 placeholder:normal-case"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Programme</label>
              <select
                value={department}
                onChange={(e) => {
                  const selected = e.target.value;
                  setDepartment(selected);
                  const prog = ALL_PROGRAMMES.find((p) => p.name === selected);
                  if (prog) {
                    const currentNorm = normalizeStudentRegNumber(regNumber);
                    const existingProg = findProgrammeForReg(currentNorm);
                    if (!currentNorm) {
                      setRegNumber(`${prog.code}/`);
                    } else if (existingProg) {
                      const rest = currentNorm.slice(existingProg.code.length);
                      if (rest.startsWith('/') || rest.startsWith('-')) {
                        setRegNumber(`${prog.code}${rest}`);
                      } else if (rest === '') {
                        setRegNumber(`${prog.code}/`);
                      }
                    }
                  }
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {UNIVERSITY_FACULTIES.map((fac) => (
                  <optgroup key={fac.id} label={fac.name}>
                    {fac.programmes.map((p) => (
                      <option key={p.code} value={p.name}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Year of Study</label>
              <select
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Postgraduate'].map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Semester</label>
              <input
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {error && <div className="text-xs text-red-600 dark:text-red-400">{error}</div>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Syncing...' : 'Continue to Student Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
