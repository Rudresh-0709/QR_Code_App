/** One current request per lane; late results are ignored even if cancellation is unavailable. */
export class RequestGate {
  private sequence = 0;
  private controller?: AbortController;
  begin() {
    this.invalidate();
    const id = this.sequence;
    const controller = new AbortController();
    this.controller = controller;
    return { signal: controller.signal, isCurrent: () => id === this.sequence && !controller.signal.aborted };
  }
  invalidate() { this.sequence++; this.controller?.abort(); }
}
