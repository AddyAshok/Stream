import { Component } from "react";

/** If a part of the reactions fails, only that part goes away; the editor and the project stay. */
export default class Guard extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.warn("Reactions:", err);
    this.props.onFail?.();
  }
  render() {
    if (!this.state.failed) return this.props.children;
    if (!this.props.isPanel) return null;
    return (
      <div role="alert">
        <p>Reactions stopped working. The rest of the editor is not affected.</p>
        <button className="btn small" type="button" onClick={() => this.setState({ failed: false })}>Try again</button>
      </div>
    );
  }
}
