// The standalone page loads the localization runtime before main.mjs.
interface Window {
  S88L10n?: { ready?(): Promise<void> };
}
