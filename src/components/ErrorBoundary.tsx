import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-screen bg-[#1B1612] text-[#FFF9E6] flex items-center justify-center p-6">
          <div className="max-w-md w-full pixel-panel-gold p-5 text-center space-y-4">
            <h1 className="font-display text-lg font-bold text-[#FFE899]">
              Connection Interrupted
            </h1>
            <p className="text-xs text-[#E2D7C3] leading-relaxed">
              Something went wrong while rendering the game. Your local progress is safe.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="game-btn btn-lime px-6 h-10 text-xs font-pixel font-bold"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
