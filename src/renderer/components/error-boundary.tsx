import { Component, type ErrorInfo, type ReactNode } from "react";

/** Props of `ErrorBoundary`. */
interface ErrorBoundaryProps {
  /** What the guarded part is called in the error log, e.g. "The episode list". */
  partName: string;
  /** Shown in the part's place after it failed; null shows nothing. */
  fallback: ReactNode;
  /** When this changes (e.g. something else was chosen), the part is tried again. */
  resetKey?: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasFailed: boolean;
}

/**
 * Keeps an error in one part of a window from taking down the rest: if drawing the part throws, the part
 * is replaced by its fallback and the error is logged, while everything outside it keeps working. A
 * change of `resetKey` tries the part again.
 *
 * It is a class because React offers error boundaries only as class components. It catches errors while
 * drawing and in effects, not in click handlers or timers, which report their own errors.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasFailed: false };

  /** Switches to the fallback when a part below throws while drawing. */
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasFailed: true };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(
      `${this.props.partName} failed and was replaced by a fallback.`,
      error,
      errorInfo.componentStack,
    );
  }

  override componentDidUpdate(previousProps: ErrorBoundaryProps): void {
    if (this.state.hasFailed && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasFailed: false });
    }
  }

  override render(): ReactNode {
    return this.state.hasFailed ? this.props.fallback : this.props.children;
  }
}
