import { Component, type ReactNode } from 'react';

/** Keeps the bar and the footer when a page cannot be shown. `at` is the address: a new one is a new chance.
    `quiet` is for what the page can do without. */
export class PageError extends Component<{ at: string; quiet?: boolean; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(before: { at: string }) {
    if (this.state.failed && before.at !== this.props.at) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.quiet) return null;
    return (
      <div role="alert" className="page-gutter mx-auto flex min-h-[70svh] max-w-[1600px] flex-col items-start justify-center pt-16">
        <h1 className="section-title">This page did not load</h1>
        <p className="mt-3 text-[17px] text-muted-foreground">The connection may have dropped.</p>
        <button type="button" onClick={() => location.reload()} className="btn-solid mt-6 inline-flex h-12 items-center rounded-md px-5 text-[16px]">Try again</button>
      </div>
    );
  }
}
