/** The shortest password we accept when someone sets a new one (sign-up and reset). */
export const MIN_PASSWORD_LENGTH = 8;

/** Plain-language reason a new password is not acceptable, or null when it is fine. */
export function passwordProblem(password: string, confirm?: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  if (confirm !== undefined && password !== confirm) return 'The two passwords do not match';
  return null;
}
