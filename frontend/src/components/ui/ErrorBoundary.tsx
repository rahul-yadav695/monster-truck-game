import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Last line of defence. A WebGL context failure or a bad save should show a
 * recoverable screen, not a blank page.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Turbo Trucks] fatal error', error, info.componentStack);
  }

  private reload = () => {
    window.location.href = '/';
    window.location.reload();
  };

  private hardReset = () => {
    try {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith('turbotrucks:')) window.localStorage.removeItem(key);
      }
    } catch {
      /* storage unavailable — nothing to clear */
    }
    this.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="bg-arcade-radial flex h-full w-full flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-3xl uppercase tracking-wider text-flame-400 text-outline">
          Engine Trouble
        </h1>
        <p className="mt-3 max-w-md text-sm text-white/60">
          Something went wrong and the game had to stop. Your progress is saved.
        </p>
        <pre className="mt-4 max-h-32 max-w-md overflow-auto rounded-xl bg-black/50 p-3 text-left text-[11px] text-white/40">
          {error.message}
        </pre>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={this.reload}
            className="btn-arcade bg-gradient-to-b from-flame-400 to-flame-600 px-6 py-3 text-sm"
          >
            Restart Game
          </button>
          <button
            type="button"
            onClick={this.hardReset}
            className="btn-arcade border border-white/15 bg-white/5 px-6 py-3 text-sm"
          >
            Clear Saved Data
          </button>
        </div>
      </div>
    );
  }
}

/** Shown when WebGL is entirely unavailable. */
export function WebGLUnsupported() {
  return (
    <div className="bg-arcade-radial flex h-full w-full flex-col items-center justify-center px-6 text-center">
      <h1 className="font-display text-2xl uppercase tracking-wider text-flame-400 text-outline">
        WebGL Required
      </h1>
      <p className="mt-3 max-w-md text-sm text-white/60">
        This game needs WebGL to render its 3D world, and your browser could not create a 3D
        context. Try a different browser, or enable hardware acceleration in your settings.
      </p>
    </div>
  );
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}
