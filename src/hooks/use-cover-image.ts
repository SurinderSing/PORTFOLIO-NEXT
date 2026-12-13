'use client';

import { useCallback, useRef, useState } from 'react';
import { validateImageUrl } from '@/utils/image-providers';

export interface UseCoverImageResult {
  /** Current error message, or null when the link is acceptable */
  error: string | null;
  /** Update the link. A shown error clears as soon as the link becomes valid. */
  handleChange: (url: string) => void;
  /** Re-check the link. Use on blur, not on each keystroke. */
  handleBlur: () => void;
  /** Re-check the link now. Returns false when the form must not submit. */
  validate: () => boolean;
}

/** Error for a URL, or null when it is acceptable */
function getError(url: string): string | null {
  return validateImageUrl(url).error ?? null;
}

/**
 * Shared cover image URL state for blog forms.
 *
 * The initial value is checked on mount, so a post that already holds a bad
 * link shows the error as soon as the editor opens. Errors are added on blur
 * and on submit only, never while the user is still typing.
 */
export function useCoverImage(
  initialUrl: string,
  setValue: (url: string) => void
): UseCoverImageResult {
  const [error, setError] = useState<string | null>(() => getError(initialUrl));
  const latestUrl = useRef(initialUrl);

  const handleChange = useCallback(
    (url: string) => {
      latestUrl.current = url;
      setValue(url);
      // Clear a shown error once the link is fixed. Do not add new errors while typing.
      setError((prev) => (prev && getError(url) === null ? null : prev));
    },
    [setValue]
  );

  const handleBlur = useCallback(() => {
    setError(getError(latestUrl.current));
  }, []);

  const validate = useCallback(() => {
    const nextError = getError(latestUrl.current);
    setError(nextError);
    return nextError === null;
  }, []);

  return { error, handleChange, handleBlur, validate };
}
