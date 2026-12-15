import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildTournamentMetadata } from '@/lib/roomMetadata';

interface TournamentLayoutProps {
  children: ReactNode;
  params: { code: string };
}

export async function generateMetadata({
  params,
}: {
  params: { code: string };
}): Promise<Metadata> {
  return buildTournamentMetadata(params.code);
}

export default function TournamentLayout({ children }: TournamentLayoutProps): JSX.Element {
  return <>{children}</>;
}
