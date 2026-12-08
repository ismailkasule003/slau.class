import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FileUp,
  FolderOpen,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  formatFileSizeBytes,
  isSafeDownloadUrl,
  isSafeHttpUrl,
  type CourseUnit,
  type MaterialCategory,
} from '../types/academic';

const MAX_INLINE_FILE_BYTES = 380 * 1024; // ~380 KB keeps base64 safely < 520 KB inside Firestore 1 MB limit

interface StagedDroppedFile {
  id: string;
  title: string;
  fileName: string;
  category: MaterialCategory;
  fileSizeBytes: number;
  mimeType: string;
  fileDataUrl?: string;
  exceedsInlineLimit: boolean;
}

export interface LecturerResourceDropzoneProps {
  courses: CourseUnit[];
  courseId: string;
  onChangeCourseId: (nextId: string) => void;
  title: string;
  onChangeTitle: (nextTitle: string) => void;
  category: MaterialCategory;
  onChangeCategory: (nextCat: MaterialCategory) => void;
  fileName: string;
  onChangeFileName: (nextName: string) => void;
  resourceUrl: string;
  onChangeResourceUrl: (nextUrl: string) => void;
  description: string;
  onChangeDescription: (nextDesc: string) => void;
  onPublishMaterial: (input: {
    course: CourseUnit;
    title: string;
    category: MaterialCategory;
    description?: string;
    resourceUrl?: string;
    fileName?: string;
    fileDataUrl?: string;
    fileSizeBytes?: number;
    mimeType?: string;
  }) => Promise<void>;
  onResetForm: () => void;
}

function inferTitleFromFileName(name: string): string {
  const withoutExt = name.replace(/\.[^/.]+$/, '');
  const spaced = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!spaced) return 'Course Resource';
  return spaced.replace(/\b\w/g, (ch) => ch.toUpperCase()).slice(0, 140);
}

function inferCategoryFromFileName(name: string, fallback: MaterialCategory): MaterialCategory {
  const lower = name.toLowerCase();
  if (lower.endsWith('.ppt') || lower.endsWith('.pptx') || lower.endsWith('.key') || lower.includes('slide')) {
    return 'slides';
  }
  if (lower.includes('syllabus') || lower.includes('outline')) {
    return 'syllabus';
  }
  if (lower.includes('lab') || lower.includes('practical') || lower.includes('exercise')) {
    return 'lab_guide';
  }
  if (lower.includes('reading') || lower.includes('paper') || lower.includes('chapter')) {
    return 'reading';
  }
  if (lower.endsWith('.pdf') || lower.endsWith('.doc') || lower.endsWith('.docx') || lower.endsWith('.txt')) {
    return 'lecture_notes';
  }
  return fallback;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file contents.'));
      }
    };
    reader.onerror = () => reject(new Error(`Unable to read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export function LecturerResourceDropzone({
  courses,
  courseId,
  onChangeCourseId,
  title,
  onChangeTitle,
  category,
  onChangeCategory,
  fileName,
  onChangeFileName,
  resourceUrl,
  onChangeResourceUrl,
  description,
  onChangeDescription,
  onPublishMaterial,
  onResetForm,
}: LecturerResourceDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<StagedDroppedFile[]>([]);
  const [dropError, setDropError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const dragDepthRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const ingestFileList = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setDropError('');

    const nextStaged: StagedDroppedFile[] = [];
    for (const file of list) {
      const inferredCategory = inferCategoryFromFileName(file.name, category);
      const inferredTitle = inferTitleFromFileName(file.name);
      const tooLarge = file.size > MAX_INLINE_FILE_BYTES;
      let dataUrl: string | undefined;

      if (!tooLarge) {
        try {
          const raw = await readFileAsDataUrl(file);
          if (isSafeDownloadUrl(raw)) {
            dataUrl = raw;
          } else if (raw.length > 550000) {
            // Encoded output exceeded document limit
          } else {
            // Normalize arbitrary small binary/text mime into octet-stream? Keep only allowed safe formats or inform user.
          }
        } catch {
          setDropError(`Unable to read "${file.name}" from disk.`);
        }
      }

      nextStaged.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: inferredTitle,
        fileName: file.name.slice(0, 200),
        category: inferredCategory,
        fileSizeBytes: file.size,
        mimeType: file.type || 'application/octet-stream',
        fileDataUrl: dataUrl,
        exceedsInlineLimit: tooLarge || (!dataUrl && file.size > 0),
      });
    }

    if (nextStaged.length === 1 && stagedFiles.length === 0) {
      const only = nextStaged[0];
      if (!title.trim()) onChangeTitle(only.title);
      if (!fileName.trim()) onChangeFileName(only.fileName);
      onChangeCategory(only.category);
    } else if (nextStaged.length > 0 && !fileName.trim()) {
      onChangeFileName(nextStaged[0].fileName);
      if (!title.trim()) onChangeTitle(nextStaged[0].title);
    }

    setStagedFiles((prev) => [...prev, ...nextStaged].slice(0, 10));
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      void ingestFileList(e.dataTransfer.files);
    }
  };

  const handleBrowseChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void ingestFileList(e.target.files);
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDropError('');
    const course = courses.find((c) => c.id === courseId);
    if (!course) {
      setDropError('Select a course unit first.');
      return;
    }

    const cleanUrl = resourceUrl.trim();
    if (cleanUrl && !isSafeHttpUrl(cleanUrl)) {
      setDropError('External resource link must start with https:// or http://.');
      return;
    }

    if (stagedFiles.length === 0 && !title.trim()) {
      setDropError('Drop a file above or enter a document title.');
      return;
    }

    setPublishing(true);
    try {
      if (stagedFiles.length > 0) {
        for (let i = 0; i < stagedFiles.length; i++) {
          const sf = stagedFiles[i];
          const itemTitle =
            stagedFiles.length === 1 && title.trim()
              ? title.trim()
              : sf.title.trim() || inferTitleFromFileName(sf.fileName);
          await onPublishMaterial({
            course,
            title: itemTitle,
            category: stagedFiles.length === 1 ? category : sf.category,
            description: description.trim() || undefined,
            resourceUrl: cleanUrl || undefined,
            fileName: sf.fileName,
            fileDataUrl: sf.fileDataUrl,
            fileSizeBytes: sf.fileSizeBytes,
            mimeType: sf.mimeType,
          });
        }
      } else {
        await onPublishMaterial({
          course,
          title: title.trim(),
          category,
          description: description.trim() || undefined,
          resourceUrl: cleanUrl || undefined,
          fileName: fileName.trim() || undefined,
        });
      }

      setStagedFiles([]);
      onResetForm();
    } finally {
      setPublishing(false);
    }
  };

  const hasOversizeQueued = stagedFiles.some((f) => f.exceedsInlineLimit);

  return (
    <form
      onSubmit={handleSubmit}
      className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-[#9E0B1E] dark:text-rose-400 shrink-0" />
            <span>Course Resource Library Uploader</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Drag and drop PDFs, slides, or notes to share directly to student module cards and notify enrolled students.
          </p>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium mb-1">Course Unit</label>
        <select
          required
          value={courseId}
          onChange={(e) => onChangeCourseId(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="">Select course unit...</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>
      </div>

      {/* Drag and Drop File Zone */}
      <div
        role="button"
        tabIndex={0}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        aria-label="Drag and drop course files or click to browse"
        className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors select-none ${
          isDragging
            ? 'border-[#9E0B1E] bg-rose-50/70 dark:bg-rose-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 hover:border-[#9E0B1E]/60 hover:bg-slate-100/70 dark:hover:bg-slate-900'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.md,.csv,.zip,.png,.jpg,.jpeg,.webp"
          onChange={handleBrowseChange}
          className="hidden"
        />
        <FileUp
          className={`w-7 h-7 mx-auto mb-2 ${
            isDragging ? 'text-[#9E0B1E] dark:text-rose-300' : 'text-slate-400 dark:text-slate-500'
          }`}
        />
        <div className="text-xs font-semibold text-slate-900 dark:text-white">
          {isDragging ? 'Drop files to attach to Course Resource Library' : 'Drag & drop PDFs, slides, or notes here'}
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
          or <span className="text-[#9E0B1E] dark:text-rose-300 font-medium underline">browse computer files</span> · Direct download supported up to 380 KB per file
        </div>
      </div>

      {dropError && (
        <div
          role="alert"
          className="flex items-start gap-2 p-2.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{dropError}</span>
        </div>
      )}

      {stagedFiles.length > 0 && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Staged Files ({stagedFiles.length})</span>
            <button
              type="button"
              onClick={() => setStagedFiles([])}
              className="text-[11px] font-medium text-slate-500 hover:text-red-600 dark:hover:text-red-400"
            >
              Clear All
            </button>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {stagedFiles.map((sf) => (
              <div
                key={sf.id}
                className="flex items-start justify-between gap-2 p-2 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 font-inter text-[11px] text-slate-500 dark:text-slate-400">
                    <FileText className="w-3 h-3 shrink-0" />
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {sf.fileName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">{formatFileSizeBytes(sf.fileSizeBytes)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {sf.fileDataUrl ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Direct file ready for student download</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                        <AlertCircle className="w-3 h-3" />
                        <span>Over 380 KB — attach a cloud link below for full file download</span>
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStagedFiles((prev) => prev.filter((x) => x.id !== sf.id))}
                  aria-label={`Remove ${sf.fileName}`}
                  className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium mb-1">
          Document Title {stagedFiles.length > 1 ? <span className="text-slate-400 font-normal">(Auto-named per file)</span> : ''}
        </label>
        <input
          type="text"
          required={stagedFiles.length === 0}
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder="e.g., Week 3 Lecture Notes & Slides"
          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => onChangeCategory(e.target.value as MaterialCategory)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="lecture_notes">Lecture Notes</option>
            <option value="slides">Slides</option>
            <option value="syllabus">Syllabus</option>
            <option value="lab_guide">Lab Guide</option>
            <option value="reading">Reading</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">File Name</label>
          <input
            type="text"
            value={fileName}
            onChange={(e) => onChangeFileName(e.target.value)}
            placeholder="notes_week3.pdf"
            className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium mb-1">
          Resource / Cloud Link {hasOversizeQueued ? '(Recommended for >380 KB files)' : '(Optional)'}
        </label>
        <input
          type="url"
          value={resourceUrl}
          onChange={(e) => onChangeResourceUrl(e.target.value)}
          placeholder="https://drive.google.com/..."
          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        />
      </div>

      <div>
        <label className="block text-xs font-medium mb-1">Lecture Summary / Notes</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => onChangeDescription(e.target.value)}
          placeholder="Key topics covered, study notes, or reading instructions..."
          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        />
      </div>

      <button
        type="submit"
        disabled={publishing || courses.length === 0}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
      >
        <Upload className="w-4 h-4" />
        <span>
          {publishing
            ? 'Publishing to Library...'
            : stagedFiles.length > 1
              ? `Publish ${stagedFiles.length} Files & Notify Students`
              : 'Publish to Course Library & Notify Students'}
        </span>
      </button>
    </form>
  );
}
