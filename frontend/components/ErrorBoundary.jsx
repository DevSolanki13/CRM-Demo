import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw, Copy, Check } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { 
      hasError: false, 
      error: null, 
      errorInfo: null,
      copied: false 
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error("ErrorBoundary caught an unhandled exception:", error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = async () => {
    if (this.props.onResetState) {
      try {
        await this.props.onResetState();
        this.setState({ hasError: false, error: null, errorInfo: null });
      } catch (err) {
        console.error("Failed to reset state via ErrorBoundary:", err);
        window.location.reload();
      }
    } else {
      window.location.reload();
    }
  };

  handleCopyError = () => {
    const text = `Error: ${this.state.error?.message}\n\nStack: ${this.state.error?.stack}\n\nComponent: ${this.state.errorInfo?.componentStack}`;
    navigator.clipboard.writeText(text).then(() => {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2000);
    });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] flex items-center justify-center p-6 select-none font-sans">
          <div className="max-w-xl w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-[0_8px_24px_rgba(18,22,28,0.12)] p-8 space-y-6">
            
            {/* Header Badge & Title */}
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-[var(--danger)]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)]">
                    System Error 500
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">Client-Side Exception Caught</span>
                </div>
                <h2 className="text-lg font-display font-extrabold text-[var(--ink)] mt-1">
                  Something interrupted the sales console
                </h2>
              </div>
            </div>

            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              An unexpected render error occurred in this module. Your CRM database is preserved, and you can recover instantly using the options below.
            </p>

            {/* Error Message Box */}
            <div className="p-3.5 bg-[var(--surface-tint)] border border-[var(--border)] rounded-xl font-mono text-[11px] text-[var(--danger)] break-words">
              <strong>Error:</strong> {this.state.error?.message || "Unknown client exception"}
            </div>

            {/* Expandable Stack Trace */}
            {this.state.error?.stack && (
              <details className="group border border-[var(--border)] rounded-xl overflow-hidden text-xs">
                <summary className="px-3.5 py-2.5 bg-[var(--canvas)] text-[var(--ink-muted)] cursor-pointer font-medium hover:text-[var(--ink)] flex items-center justify-between">
                  <span>View technical diagnostics</span>
                  <span className="text-[10px] font-mono text-[var(--ink-muted)] group-open:rotate-180 transition-transform">▼</span>
                </summary>
                <div className="p-3.5 bg-[var(--ink)] text-[var(--primary-border)] font-mono text-[10px] max-h-48 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {this.state.error.stack}
                  {this.state.errorInfo?.componentStack}
                </div>
              </details>
            )}

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[var(--border)]">
              <button
                onClick={this.handleCopyError}
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--canvas)] hover:bg-[var(--border-subtle)] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center gap-2 transition-colors"
                title="Copy error details to clipboard"
              >
                {this.state.copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                    <span className="text-[var(--success)]">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Diagnostics</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={this.handleReset}
                  className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--primary-subtle)] hover:bg-[var(--primary-border)] text-[var(--primary)] border border-[var(--primary-border)] flex items-center justify-center gap-2 transition-colors"
                  title="Reset demo data to default clean state"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Demo State</span>
                </button>

                <button
                  onClick={this.handleReload}
                  className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white flex items-center justify-center gap-2 transition-colors shadow-2xs"
                  title="Reload current page"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reload Console</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
