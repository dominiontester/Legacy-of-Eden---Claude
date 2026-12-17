import { Component, ReactNode, useEffect, useState } from 'react';

/** Shows what went wrong on screen, so a tester on a phone can report more than "black screen". */
class Boundary extends Component<{ onError: (m: string) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    this.props.onError(`${error.name}: ${error.message}`);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function CrashGuard({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const onError = (e: ErrorEvent) => setMessage(`${e.message} (${e.lineno}:${e.colno})`);
    const onReject = (e: PromiseRejectionEvent) => {
      // Blocked autoplay is normal before the first tap and breaks nothing
      if (e.reason?.name !== 'NotAllowedError') setMessage(String(e.reason));
    };
    const onLost = () => setMessage('Graphics context lost (webglcontextlost)');
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onReject);
    window.addEventListener('webglcontextlost', onLost, true);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onReject);
      window.removeEventListener('webglcontextlost', onLost, true);
    };
  }, []);

  return (
    <>
      <Boundary onError={setMessage}>{children}</Boundary>
      {message && (
        <div className="fixed inset-x-2 bottom-2 z-[999] p-3 rounded-lg bg-[#3b0a14] border border-rose-500 text-[11px] font-mono text-rose-100 break-words">
          <div className="font-bold">Error — send a screenshot of this:</div>
          <div>{message}</div>
          <button type="button" onClick={() => window.location.reload()} className="mt-2 px-3 py-1.5 rounded bg-rose-600 font-bold cursor-pointer">
            Reload
          </button>
        </div>
      )}
    </>
  );
}
