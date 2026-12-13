'use client';

import React from 'react';
import { AlertCircle, Info } from 'lucide-react';
import {
  DEFAULT_IMAGE_URL_PLACEHOLDER,
  getSupportedProviderNames,
} from '@/utils/image-providers';

export interface CoverImageFieldProps {
  value: string;
  /** Error from `useCoverImage`, or null */
  error: string | null;
  onChange: (value: string) => void;
  onBlur: () => void;
  /** Input scale: `sm` for dense admin forms, `md` for the public editor */
  size?: 'sm' | 'md';
  /** Extra classes for the grid cell that holds the field */
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md', string> = {
  sm: 'bg-background px-3 py-2 text-xs',
  md: 'bg-card/80 px-3 py-2.5 text-sm',
};

/** Cover image URL input with provider help text. Shared by both blog forms. */
export default function CoverImageField({
  value,
  error,
  onChange,
  onBlur,
  size = 'md',
  className = '',
}: CoverImageFieldProps) {
  const providerList = getSupportedProviderNames().join(', ');

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="text-xs font-bold text-muted-foreground">
        Cover Image URL
      </label>
      <input
        type="url"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={DEFAULT_IMAGE_URL_PLACEHOLDER}
        className={`w-full rounded-lg border text-foreground focus:outline-none focus:ring-1 focus:ring-primary ${
          SIZE_CLASSES[size]
        } ${error ? 'border-red-500/60 focus:ring-red-500' : 'border-border'}`}
      />
      {error ? (
        <div className="flex items-start gap-1.5 text-[11px] text-red-500">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <div>
            <p>{error}</p>
            <p className="text-muted-foreground mt-1">
              Supported providers: {providerList}
            </p>
          </div>
        </div>
      ) : (
        !value && (
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Info className="h-3 w-3" />
            <span>Supported: {providerList}</span>
          </p>
        )
      )}
    </div>
  );
}
