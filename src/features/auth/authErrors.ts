/** Maps Supabase auth error messages to friendly, non-technical copy. */
export function friendlyAuthError(message: string): string {
  if (/already registered|already exists/i.test(message)) {
    return 'An account with this email already exists. Try logging in instead.';
  }
  if (/password/i.test(message) && /least|short|weak/i.test(message)) {
    return 'Your password needs at least 8 characters.';
  }
  if (/rate limit|too many/i.test(message)) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (/email address .* is invalid|email_address_invalid|unable to validate email/i.test(message)) {
    return 'We can’t send email to that address. Check it for typos and try again.';
  }
  if (/email not confirmed/i.test(message)) {
    return 'Please confirm your email first — check your inbox for the link.';
  }
  if (/invalid login|invalid credentials|credentials/i.test(message)) {
    return 'That email or password is not correct. Please try again.';
  }
  return 'Something went wrong. Please check your details and try again.';
}
