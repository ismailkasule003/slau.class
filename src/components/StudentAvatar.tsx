import React, { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { isSafeAvatarUrl } from '../types/academic';

export interface StudentAvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<StudentAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-7 h-7 text-[11px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
};

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export async function resizeAvatarImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Unable to read image file.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const targetSize = 160;
        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image canvas not available.'));
          return;
        }
        // Center-crop square thumbnail
        const minSide = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.floor((img.width - minSide) / 2));
        const sy = Math.max(0, Math.floor((img.height - minSide) / 2));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetSize, targetSize);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        if (dataUrl.length > 145000) {
          resolve(canvas.toDataURL('image/jpeg', 0.65));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('Selected file is not a valid PNG, JPG, or WebP image.'));
      img.src = result;
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function StudentAvatar({
  name,
  photoUrl,
  size = 'sm',
  className = '',
}: StudentAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const validUrl = !imgFailed && isSafeAvatarUrl(photoUrl) ? photoUrl!.trim() : '';
  const initials = getInitials(name);

  if (validUrl) {
    return (
      <img
        src={validUrl}
        alt={`${name} profile photo`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${SIZE_CLASSES[size]} rounded-full inline-flex items-center justify-center font-inter font-semibold bg-[#9E0B1E]/10 text-[#9E0B1E] dark:bg-rose-950/50 dark:text-rose-300 border border-[#9E0B1E]/20 dark:border-rose-800/50 shrink-0 select-none ${className}`}
    >
      {initials}
    </span>
  );
}

export interface StudentPhotoControlProps {
  name: string;
  photoUrl?: string | null;
  onSavePhoto: (nextUrl: string) => Promise<void>;
  compact?: boolean;
}

export function StudentPhotoControl({
  name,
  photoUrl,
  onSavePhoto,
  compact = false,
}: StudentPhotoControlProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setSaving(true);
    try {
      const dataUrl = await resizeAvatarImageFile(file);
      await onSavePhoto(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative inline-flex items-center gap-2">
      <button
        type="button"
        disabled={saving}
        onClick={() => {
          setError('');
          fileInputRef.current?.click();
        }}
        title={photoUrl ? 'Click image to change photo' : 'Click image to add photo'}
        aria-label={photoUrl ? 'Change profile photo' : 'Add profile photo'}
        className="group relative inline-flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E0B1E] disabled:opacity-60 cursor-pointer"
      >
        <StudentAvatar name={name} photoUrl={photoUrl} size={compact ? 'sm' : 'lg'} />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-slate-950/45 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <Camera className={compact ? 'w-3 h-3' : 'w-4 h-4'} />
        </span>
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />

      {error && (
        <span role="alert" className="text-[11px] text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </div>
  );
}
