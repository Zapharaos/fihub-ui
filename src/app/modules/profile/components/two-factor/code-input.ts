/** A complete authenticator code: 6 digits */
export function isCompleteCode(code: string | null | undefined): boolean {
  return /^\d{6}$/.test(code ?? '');
}
