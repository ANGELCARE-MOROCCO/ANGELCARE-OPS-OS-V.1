/** UI timing mirrors the configured Auth authority; GoTrue alone verifies/consumes tokens. */
export function emailChallengeTiming(requestStartedAt: number) {
  const expiry = Number(process.env.ANGELCARE_CUSTOMER_EMAIL_OTP_EXP_SECONDS)
  const resend = Number(process.env.ANGELCARE_CUSTOMER_EMAIL_RESEND_SECONDS)
  return {
    challengeExpiresAt: Number.isInteger(expiry) && expiry > 0 ? requestStartedAt + expiry * 1000 : undefined,
    resendAvailableAt: requestStartedAt + (Number.isInteger(resend) && resend > 0 ? resend : 60) * 1000
  }
}
