import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildRoomMetadata } from '@/lib/roomMetadata';

interface RoomLayoutProps {
  children: ReactNode;
  params: Promise<{ code: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  return buildRoomMetadata(code);
}

export default function RoomLayout({ children }: RoomLayoutProps): ReactNode {
  return <>{children}</>;
}
