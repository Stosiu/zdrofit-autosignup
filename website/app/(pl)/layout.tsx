import type { ReactNode } from 'react';
import { Shell, metadataFor } from '../shell';

export { viewport } from '../shell';
export const metadata = metadataFor('pl');

export default function Layout({ children }: { children: ReactNode }) {
  return <Shell locale="pl">{children}</Shell>;
}
