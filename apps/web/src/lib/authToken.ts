'use client';

let currentAccessToken: string | null = null;

export function getCurrentAuthToken(): string | null {
  return currentAccessToken;
}

export function setCurrentAuthToken(token: string | null): void {
  const normalized = token?.trim() ?? '';
  currentAccessToken = normalized.length > 0 ? normalized : null;
}
