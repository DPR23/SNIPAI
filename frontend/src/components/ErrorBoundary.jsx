import { Component } from 'react';

// Shows a message instead of a blank page if a component crashes while
// rendering. React only supports this through a class.
export default class ErrorBoundary extends Component {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch(error, info) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-semibold">This page stopped working</h1>
        <p className="text-neutral-600">Unsaved edits are kept in this browser, so you can safely reload.</p>
        <button type="button" className="btn btn-dark" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
