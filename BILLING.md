# RevolverMaps · Paystack setup for Michael Karina

## Before collecting money
1. [Create a Paystack account](https://dashboard.paystack.com/signup) in Kenya. Complete identity and business verification. Confirm settlement details directly with Paystack. For USD, confirm eligibility and a supported Kenyan USD bank account before enabling cards. Check whether your Equity account qualifies. Enable Mobile Money under Preferences for Kenyan M-PESA.
2. Use commercial hosting before taking payments. [Vercel Hobby](https://vercel.com/docs/plans/hobby) is for personal, non-commercial use. Review the cost before upgrading. Keep private Blob connected. Back up the member store and preserve the existing encryption key. Change the previously shared administrator password privately and use multifactor authentication on provider accounts.
3. Confirm pricing, refund terms and support details. Monthly rates are USD 5, 10 and 20. Annual totals are USD 57, 114 and 228 after 5% off. Two and three years save 10% and 20% respectively. Purchases are one-time. KES amounts require a separate quote.
4. The private Blob preview permits 100 accounts. Map creation limits apply, traffic targets are illustrative and visitor history is temporary. Do not promise production scale, durable analytics or 24/7 uptime. Migrate account and payment records to transactional storage and reconcile payments and refunds before scaling.

## Set up a test first

Use private server environment variables. Never paste keys into chat, public files or browser code. Use a separate non-production installation with isolated durable storage, separate credentials and an HTTPS origin. Shared preview storage is blocked.

| Variable | Test | Production after approval |
| --- | --- | --- |
| CHECKOUT_ORIGIN | Exact test origin with https and no trailing slash | https://revolvermaps-live-mk.vercel.app |
| CHECKOUT_MODE | test | live |
| PAYSTACK_SECRET_KEY | Account test secret sk_test_… | Live secret sk_live_… |
| PAYSTACK_WEBHOOK_SECRET | Test signing secret whsec_… if issued | Corresponding live secret if issued |
| PAYSTACK_USD_ENABLED | yes for USD cards | yes only if approved |
| PAYSTACK_MPESA_ENABLED | yes for M-PESA | yes only if approved |
| CHECKOUT_APPROVED | Leave unset | PAYSTACK-USD-5-10-20-100-95-90-80-v3 |
| DIRECT_KES_ENABLED | Leave unset | Leave unset for automatic checkout |

Register the [webhook](https://paystack.com/docs/payments/webhooks/) on the matching domain with path /api/paystack for charge.success. For production the URL is https://revolvermaps-live-mk.vercel.app/api/paystack. If Paystack uses the legacy X-Paystack-Signature header signed with the API key, leave PAYSTACK_WEBHOOK_SECRET unset. Redeploy after configuration. Check that the merchant account receives funds. The application never transfers funds to a bank itself.

## Emails and direct transfers
In [Admin](https://revolvermaps-live-mk.vercel.app/admin) save a Resend sending key, a sender on a [verified domain](https://resend.com/domains) and the confirmed Gmail address as report recipient. Only that address can receive these payment alerts. The automatic release switch is independent. Verify delivery in Resend. No payment codes or PINs are mailed.

Hosted KES orders activate on provider verification without owner action. An email is attempted after enrollment. No five-minute wait applies. A failed email does not reverse enrollment. The customer signs in, requests a plan in KSh, then opens My account after you issue a quote, selects Pay with M-PESA and authorizes the payment on their phone.

Personal Send Money has no provider feed in this project. Only if you want manual verification, disable hosted M-PESA and set DIRECT_KES_ENABLED to yes with mail configured on commercial hosting. New direct quotes then show the configured phone to the account holder. Alerting starts on code submission. Check the transaction in your own statement, including sender, exact amount, time and code. Approve or reject in Customers. A second email is scheduled five minutes after submission. The app attempts cancellation on review. Check the dashboard if delivery fails. Never accept screenshots alone, return money to a different number or request a PIN. Resolve disputes and reversals through the original provider. No refunds are automated.

## Launch checks
- Use a separate preview customer. Test card success and cancellation, a hosted KSh quote, a failed payment, a closed browser followed by webhook confirmation, repeated notifications, and a delayed confirmation. The test receipt must leave the subscription unchanged. Confirm webhook 200 responses in the provider dashboard.
- Compare gross amount, merchant, method, customer, reference and currency with your records. Check actual settlement and email delivery during a controlled live verification before advertising payments. A mismatch must leave access unchanged. Use Check payment in My account to reconcile delayed results. Never ask someone to pay twice.
- Keep a record of refunds, manual reviews and late settlements. Reconcile with provider reports. There is no automated chargeback handling. Monitor failed callbacks and the provider's retry window.
- For a new release, run npm test and npm run build. Keep the server configuration out of the source archive.

## Renewals and referrals

Trials are seven days. The server allows 72 hours after the displayed renewal deadline. After that, known customer map IDs stop recording and serving visits. Sign-in and renewals remain available. Terms are extended from the later of verification or the previous expiry date. Map access can take up to 30 seconds to refresh across servers. Private Blob is the supported membership store for this rollout.

The optional REFERRAL_PERCENT is a whole percentage from 1 through 100, off by default. Set only after publishing and approving payout rules. New signups keep the rate at registration. A qualifying purchase is the first verified live receipt or manually verified M-PESA receipt. Pending commissions are calculated separately in USD and KES, rounded down to minor units. Review refunds, chargebacks and related accounts before any payout. There is no transfer or disbursement service connected. See the customer's Billing tab for referral details.
