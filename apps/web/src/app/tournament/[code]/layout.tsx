import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildTournamentMetadata } from '@/lib/roomMetadata';

interface TournamentLayoutProps {
  children: ReactNode;
  params: Promise<{ code: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  return buildTournamentMetadata(code);
}

export default function TournamentLayout({ children }: TournamentLayoutProps): ReactNode {
  return <>{children}</>;
}
