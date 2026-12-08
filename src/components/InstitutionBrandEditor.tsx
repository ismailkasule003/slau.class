import React, { useState } from 'react';
import { ImagePlus, RotateCcw, Save } from 'lucide-react';
import { DEFAULT_INSTITUTION, useAcademic } from '../context/AcademicContext';
import { isSafeHttpUrl, sanitizeMoneyInput } from '../types/academic';

async function resizeImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 240;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Unable to decode image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function InstitutionBrandEditor({ onSaved }: { onSaved?: () => void }) {
  const { institution, updateInstitutionConfig } = useAcademic();
  const [universityName, setUniversityName] = useState(institution.universityName);
  const [tagline, setTagline] = useState(institution.tagline);
  const [academicTerm, setAcademicTerm] = useState(institution.academicTerm);
  const [logoUrl, setLogoUrl] = useState(institution.logoUrl);
  const initialTuition = institution.defaultSemesterTuition ?? 0;
  const [defaultSemesterTuition, setDefaultSemesterTuition] = useState(
    initialTuition > 0 ? String(initialTuition) : ''
  );
  const [courseworkMinTuitionPercent, setCourseworkMinTuitionPercent] = useState(
    String(institution.courseworkMinTuitionPercent ?? 50)
  );
  const [examMinTuitionPercent, setExamMinTuitionPercent] = useState(
    String(institution.examMinTuitionPercent ?? 80)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setLogoUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (universityName.trim().length < 2) {
      setError('University name must be at least 2 characters.');
      return;
    }
    if (
      logoUrl &&
      !logoUrl.startsWith('data:image/') &&
      !logoUrl.startsWith('/src/assets/') &&
      !logoUrl.startsWith('/assets/') &&
      !isSafeHttpUrl(logoUrl)
    ) {
      setError('Logo URL must be an https:// link or an uploaded image.');
      return;
    }
    setSaving(true);
    try {
      await updateInstitutionConfig({
        universityName: universityName.trim(),
        tagline: tagline.trim(),
        academicTerm: academicTerm.trim() || 'Fall Semester 2026',
        logoUrl,
        defaultSemesterTuition: Math.max(0, Number(defaultSemesterTuition || 0)),
        courseworkMinTuitionPercent: Math.min(100, Math.max(0, Number(courseworkMinTuitionPercent || 0))),
        examMinTuitionPercent: Math.min(100, Math.max(0, Number(examMinTuitionPercent || 0))),
      });
      onSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save branding.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="h-20 min-w-20 max-w-[260px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-transparent flex items-center justify-center overflow-hidden shrink-0 px-2.5">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={universityName || 'University Logo'}
              referrerPolicy="no-referrer"
              className="max-h-16 w-auto max-w-full object-contain dark:brightness-110 hover:opacity-80 transition-opacity"
            />
          ) : (
            <ImagePlus className="w-6 h-6 text-slate-400" />
          )}
        </div>
        <div className="space-y-2 flex-1">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Institutional Crest or Logo
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Displayed at the top of the home login screen and across every student and faculty dashboard in real time.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Upload Logo</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => setLogoUrl(DEFAULT_INSTITUTION.logoUrl)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Crest</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            University / Institution Name
          </label>
          <input
            type="text"
            required
            maxLength={140}
            value={universityName}
            onChange={(e) => setUniversityName(e.target.value)}
            placeholder="e.g., Makerere University"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Active Academic Term
          </label>
          <input
            type="text"
            required
            maxLength={64}
            value={academicTerm}
            onChange={(e) => setAcademicTerm(e.target.value)}
            placeholder="e.g., Fall Semester 2026"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          Institutional Subtitle
        </label>
        <input
          type="text"
          maxLength={180}
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Course Registration, Attendance Analytics & Grade Records"
          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          Or Paste Logo Image URL (Optional)
        </label>
        <input
          type="text"
          value={logoUrl.startsWith('data:') ? '' : logoUrl}
          onChange={(e) => setLogoUrl(e.target.value)}
          placeholder="https://university.edu/assets/crest.png"
          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
        />
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div>
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Tuition Fee &amp; Assessment Approval Terms
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Default semester tuition fee and minimum tuition payment percentages required to unlock coursework and examination answer sheets.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Default Semester Tuition
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={defaultSemesterTuition}
              onChange={(e) => setDefaultSemesterTuition(sanitizeMoneyInput(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Coursework Min Tuition (%)
            </label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={courseworkMinTuitionPercent}
              onChange={(e) => setCourseworkMinTuitionPercent(sanitizeMoneyInput(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Examination Min Tuition (%)
            </label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={examMinTuitionPercent}
              onChange={(e) => setExamMinTuitionPercent(sanitizeMoneyInput(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3.5 py-2.5">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors whitespace-nowrap"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Institutional Identity'}</span>
        </button>
      </div>
    </form>
  );
}
