import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildRoomMetadata } from '@/lib/roomMetadata';

interface RoomLayoutProps {
  children: ReactNode;
  params: { code: string };
}

export async function generateMetadata({
  params,
}: {
  params: { code: string };
}): Promise<Metadata> {
  return buildRoomMetadata(params.code);
}

export default function RoomLayout({ children }: RoomLayoutProps): JSX.Element {
  return <>{children}</>;
}
