import React, { Component, ErrorInfo, ReactNode } from "react";
import { LogError } from "../../wailsjs/runtime/runtime";
import { AlertTriangle } from "lucide-react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    try {
      LogError(
        `Frontend React Error: ${error.message}\nStack: ${errorInfo.componentStack}`,
      );
    } catch (e) {
      console.error("Failed to log error to backend:", e);
    }
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white p-4">
          <div className="max-w-md w-full bg-gray-800 rounded-lg shadow-lg p-6 border border-red-500/50">
            <h2 className="text-xl font-bold text-red-400 mb-4 flex items-center gap-2">
              <AlertTriangle className="h-6 w-6" />
              Something went wrong
            </h2>
            <p className="text-gray-300 mb-4 text-sm">
              The application encountered an unexpected error. This issue has
              been logged.
            </p>
            {this.state.error && (
              <div className="bg-gray-950 p-3 rounded overflow-x-auto mb-6 text-xs text-red-300 font-mono">
                {this.state.error.message}
              </div>
            )}
            <button
              onClick={() => window.location.reload()}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
