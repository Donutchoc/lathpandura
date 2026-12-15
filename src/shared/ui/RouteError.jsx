import { Component } from 'react'
import { Button } from './Button'

/** Catches a crash in a page, so the rest of the app keeps working. */
export class RouteError extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="font-display text-xl font-bold text-slate-900">Something went wrong on this page</h1>
        <p className="max-w-md text-sm text-slate-600">Your data is safe. Reload the page to continue.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </div>
    )
  }
}
