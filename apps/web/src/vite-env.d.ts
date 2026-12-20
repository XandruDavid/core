interface ImportMetaEnv {
  /** Base URL of the API, e.g. https://api.example.com. Defaults to the local API. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
