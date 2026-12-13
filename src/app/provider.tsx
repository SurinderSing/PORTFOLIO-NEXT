'use client';

import React from 'react';
import { AuthProvider } from '@/hooks/use-client-auth';

export default function Providers({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
