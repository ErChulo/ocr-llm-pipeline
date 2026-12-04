/** Serialize a value exactly as every local JSON download in the app does. */
export function jsonFileText(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

/** Save a JSON value to the local device through a short-lived Blob URL. No network use. */
export function downloadJsonFile(value: unknown, fileName: string): void {
  const url = URL.createObjectURL(new Blob([jsonFileText(value)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
