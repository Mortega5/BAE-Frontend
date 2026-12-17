/** The shape of the errors the backend answers through HttpClient, as far as this section reads them. */
interface BackendErrorLike {
  error?: { error?: string; message?: string };
  message?: string;
}

/** The raw backend detail of a caught error, for the toast "view details". */
export function errorDetail(error: unknown): string | undefined {
  const e = error as BackendErrorLike | null | undefined;
  return e?.error?.error || e?.error?.message || e?.message || undefined;
}
