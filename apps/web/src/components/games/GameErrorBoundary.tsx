'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { GameId, RoomStatus } from '@boardgame/shared';
import { captureClientException } from '@/lib/posthogClient';

interface GameErrorBoundaryProps {
  gameId: GameId;
  roomCode: string;
  roomStatus: RoomStatus;
  children: ReactNode;
}

interface GameErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class GameErrorBoundary extends Component<
  GameErrorBoundaryProps,
  GameErrorBoundaryState
> {
  public constructor(props: GameErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  public static getDerivedStateFromError(error: Error): GameErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Помилка відображення гри',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    captureClientException(error, {
      gameId: this.props.gameId,
      roomCode: this.props.roomCode,
      roomStatus: this.props.roomStatus,
      componentStack: info.componentStack?.slice(0, 500),
    });
  }

  public componentDidUpdate(prevProps: GameErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      (prevProps.gameId !== this.props.gameId || prevProps.roomCode !== this.props.roomCode)
    ) {
      this.setState({ hasError: false, errorMessage: null });
    }
  }

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-2xl border border-terracotta/30 bg-surface p-6 shadow-sm">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-terracotta/15 text-terracotta">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-serif text-lg font-bold text-textPrimary">
            Помилка ігрового столу
          </h3>
          <p className="mt-1.5 text-sm text-textMuted">
            Звіт автоматично надіслано розробнику. Спробуйте перезавантажити стіл.
          </p>
          {this.state.errorMessage && (
            <p className="mt-2 truncate rounded-lg bg-canvas px-2.5 py-1 font-mono text-xs text-terracotta">
              {this.state.errorMessage}
            </p>
          )}
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: null })}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          >
            <RotateCcw className="h-4 w-4" />
            Перезавантажити стіл
          </button>
        </div>
      </div>
    );
  }
}
