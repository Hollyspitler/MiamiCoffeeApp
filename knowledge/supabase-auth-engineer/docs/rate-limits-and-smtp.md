# Auth rate limits and email (SMTP)

Sources (accessed 2026-12-09):
- Auth rate limits: https://supabase.com/docs/guides/auth/rate-limits
- Custom SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- CAPTCHA: https://supabase.com/docs/guides/auth/auth-captcha

## Limits (defaults)

| Operation | Limit |
|---|---|
| Emails sent by Auth (built-in sender) | **2 per hour per project, every plan.** Custom SMTP set in the Dashboard: 30/hour (adjustable) |
| `/auth/v1/signup`, `/recover`, `/resend`, `/magiclink`, `/otp`, `/user` | 30 requests / 5 min **per IP**, bursts 30 |
| Signup confirmation, password reset | 1 request per user per 60 s |
| `/auth/v1/verify` | 30 / 5 min per IP |
| `/auth/v1/token` (password, refresh, PKCE grants) | 150 / 5 min per IP |
| MFA challenge/verify | 15 / min per IP, not customizable |

Over the limit: HTTP 429 with `over_request_rate_limit` or `over_email_send_rate_limit`. IP forwarding (`Sb-Forwarded-For`) needs a **secret key** (publishable keys not supported), so Auth calls must go **browser → Supabase directly**, never proxied through our Functions (they'd share one IP budget).

## Built-in SMTP is not for production

- Delivers only to members of the organization's team ("Email address not authorized" for everyone else), 2/hour, no SLA, "not meant for production use".
- So sign-up confirmation and forgot password fail for real users: **custom SMTP is a launch blocker**.
- Any SMTP service works (docs list Resend, AWS SES, Postmark, SendGrid, ZeptoMail, Brevo); works on the Free Plan. Dashboard: Authentication > SMTP settings (host, port, user, password, From address). The SMTP password is entered only in the Supabase dashboard, never in the repo or Netlify.
- Hygiene: DKIM, SPF, DMARC; a separate auth sending domain (e.g. `auth.<domain>`); no marketing in auth emails; don't disable email confirmations under pressure.
- Abuse: bots signing up lists of addresses. Mitigate with CAPTCHA (hCaptcha or Cloudflare Turnstile: Auth > Bot and Abuse Protection, then pass `options: { captchaToken }`); adding one means extra CSP hosts (**to verify**).
