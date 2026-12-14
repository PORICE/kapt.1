import React from 'react';
import { SurfaceCard, Button } from '../design-system/components/Primitives';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-6">
          <SurfaceCard className="max-w-lg w-full space-y-4">
            <h1 className="font-display text-3xl font-semibold text-foreground">
              Unable to complete request
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              A platform permission or data error occurred. You can reload the workspace to recover.
            </p>
            <pre className="p-4 rounded-lg bg-background border border-border text-xs font-mono text-muted-foreground overflow-x-auto max-h-40">
              {this.state.message}
            </pre>
            <Button variant="primary" onClick={() => window.location.reload()}>
              Reload application
            </Button>
          </SurfaceCard>
        </div>
      );
    }

    return this.props.children;
  }
}
