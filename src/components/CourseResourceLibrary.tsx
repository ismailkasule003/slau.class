import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
} from 'lucide-react';
import {
  formatFileSizeBytes,
  formatSafeDate,
  isSafeDownloadUrl,
  isSafeHttpUrl,
  type CourseMaterial,
  type MaterialCategory,
} from '../types/academic';

const CATEGORY_LABELS: Record<MaterialCategory, string> = {
  lecture_notes: 'Lecture Notes',
  slides: 'Slides',
  syllabus: 'Syllabus',
  lab_guide: 'Lab Guide',
  reading: 'Reading',
};

interface CourseResourceLibraryProps {
  courseId: string;
  courseCode: string;
  courseTitle?: string;
  materials: CourseMaterial[];
  defaultExpanded?: boolean;
  onOpenFullRepository?: () => void;
}

function triggerSummaryFileDownload(material: CourseMaterial) {
  const safeNameBase = (material.fileName || `${material.courseCode}_${material.title}`)
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const fileName = safeNameBase.includes('.') ? safeNameBase : `${safeNameBase || 'resource'}.txt`;
  const content = [
    `${material.courseCode}${material.courseTitle ? ` — ${material.courseTitle}` : ''}`,
    `Title: ${material.title}`,
    `Category: ${CATEGORY_LABELS[material.category] || material.category}`,
    `Lecturer: ${material.lecturerName}`,
    material.fileName ? `Reference File: ${material.fileName}` : '',
    '',
    material.description || 'No additional text summary attached.',
  ]
    .filter(Boolean)
    .join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = fileName.endsWith('.pdf') ? `${fileName}.txt` : fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}

export function CourseResourceLibrary({
  courseId,
  courseCode,
  materials,
  defaultExpanded = false,
  onOpenFullRepository,
}: CourseResourceLibraryProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [categoryFilter, setCategoryFilter] = useState<'all' | MaterialCategory>('all');

  const courseMaterials = useMemo(
    () =>
      materials.filter(
        (m) => m.courseId === courseId && m.published !== false
      ),
    [materials, courseId]
  );

  const availableCategories = useMemo(() => {
    const seen = new Set<MaterialCategory>();
    for (const m of courseMaterials) seen.add(m.category);
    return Array.from(seen);
  }, [courseMaterials]);

  const visibleMaterials = useMemo(() => {
    if (categoryFilter === 'all') return courseMaterials;
    return courseMaterials.filter((m) => m.category === categoryFilter);
  }, [courseMaterials, categoryFilter]);

  return (
    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-[#9E0B1E] dark:hover:text-rose-300 transition-colors"
        >
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
          <FolderOpen className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
          <span>Course Resource Library</span>
          <span className="font-inter tabular-nums text-slate-500 dark:text-slate-400">
            ({courseMaterials.length})
          </span>
        </button>

        {expanded && onOpenFullRepository && courseMaterials.length > 0 && (
          <button
            type="button"
            onClick={onOpenFullRepository}
            className="text-[11px] font-medium text-[#9E0B1E] dark:text-rose-300 hover:underline whitespace-nowrap shrink-0"
          >
            All Repository Files →
          </button>
        )}
      </div>

      {expanded && (
        <div
          aria-label={`${courseCode} resource library`}
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2.5"
        >
          {courseMaterials.length === 0 ? (
            <div className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
              No PDFs, slides, or lecture notes have been shared for {courseCode} yet.
            </div>
          ) : (
            <>
              {availableCategories.length > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                      categoryFilter === 'all'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    All ({courseMaterials.length})
                  </button>
                  {availableCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                        categoryFilter === cat
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {CATEGORY_LABELS[cat] || cat}
                    </button>
                  ))}
                </div>
              )}

              <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {visibleMaterials.map((mat) => {
                  const hasDataFile = isSafeDownloadUrl(mat.fileDataUrl);
                  const hasUrl = isSafeHttpUrl(mat.resourceUrl || '');
                  const suggestedDownloadName =
                    mat.fileName?.trim() ||
                    `${mat.courseCode}_${mat.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}`;
                  const publishedLabel = formatSafeDate(mat.createdAt);
                  const sizeLabel = formatFileSizeBytes(mat.fileSizeBytes);

                  return (
                    <div
                      key={mat.id}
                      className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <FileText className="w-3 h-3 shrink-0" />
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {CATEGORY_LABELS[mat.category] || mat.category}
                          </span>
                          {mat.fileName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-inter truncate max-w-[180px]">{mat.fileName}</span>
                            </>
                          )}
                          {sizeLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-inter tabular-nums">{sizeLabel}</span>
                            </>
                          )}
                          {publishedLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-inter tabular-nums">{publishedLabel}</span>
                            </>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {mat.title}
                        </div>
                        {mat.description && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                            {mat.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {hasDataFile ? (
                          <>
                            <a
                              href={mat.fileDataUrl}
                              download={suggestedDownloadName}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap"
                            >
                              <Download className="w-3 h-3" />
                              <span>Download</span>
                            </a>
                            {hasUrl && (
                              <a
                                href={mat.resourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${mat.title} in new tab`}
                                className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 transition-colors"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </>
                        ) : hasUrl ? (
                          <>
                            <a
                              href={mat.resourceUrl}
                              download={suggestedDownloadName}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap"
                            >
                              <Download className="w-3 h-3" />
                              <span>Download</span>
                            </a>
                            <a
                              href={mat.resourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open ${mat.title} in new tab`}
                              className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 transition-colors"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => triggerSummaryFileDownload(mat)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900 transition-colors whitespace-nowrap"
                          >
                            <Download className="w-3 h-3" />
                            <span>Save Notes</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
