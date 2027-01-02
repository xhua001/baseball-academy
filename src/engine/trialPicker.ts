// Android may hide the WebView before the document picker reports a result.
// Suppress just this transition. Never leave normal background saving disabled.
let pending = false;
let timer: number | undefined;

export function closeTrialPicker() {
  pending = false;
  if (timer !== undefined) window.clearTimeout(timer);
  timer = undefined;
}

export function openTrialPicker() {
  closeTrialPicker();
  pending = true;
  // Restricted hosts sometimes ignore click() without dispatching cancel.
  timer = window.setTimeout(closeTrialPicker, 5000);
}

export function consumePickerPause() {
  const wasPending = pending;
  closeTrialPicker();
  return wasPending;
}
