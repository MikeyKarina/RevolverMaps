# RevolverMaps · Vercel setup for Mike

## Public investor preview

Open [the website](https://revolvermaps-live-mk.vercel.app/) or [the live demo](https://revolvermaps-live-mk.vercel.app/demo.html). The homepage globe uses 250 preset cities and does not track homepage visitors. Embedded maps combine 1,000 preset cities by default with locations from recorded widget loads. Preset flags and pulses are decorative. Only recorded loads count toward visit totals. The installer lets you turn off city markers or the globe’s starry background. URLs support `sample=0` and `sky=0` for these options.

This source snapshot includes the website, server routes, widget assets, tests and optional workflow. It excludes credentials, hosted records, external schedulers and generated build files. For a clean local check with Node.js 24, run `npm install`, `npm run build` and `npm test` in the extracted folder. Use the Windows launcher below to preview. Keep the ZIP private. Share the public preview URL with investors.

Registration requires a username, an email address and matching passwords. The form checks email format only. In [Admin](https://revolvermaps-live-mk.vercel.app/admin), **People** manages plans, map limits and extensions in days, months or years. Removing an account revokes sign-in and preserves existing widgets and records for restoration. Changes do not collect payments. **Overview** summarizes this server’s traffic and **Activity & security** contains password settings.

Create a trial account, sign in, choose **Get a Widget**, and copy the generated code into a custom HTML block. For a website builder that accepts embed URLs, use the widget URL in its embed or iframe block. A normal hyperlink just opens the map. Publish the page and visit from another device. A builder that strips scripts may require the iframe option. Visitor locations depend on the hosting provider’s approximate geolocation.

The trial lasts seven days and allows up to ten maps. After expiry, map creation and editing are restricted. Existing embeds may continue receiving visits. The monthly prices are Starter $5, Pro $10 and Agency $20. A one-year purchase uses the monthly rate. Two years save 10%, and three years save 20%. Edit lib/plans.js to configure rates after approval. Legacy Plus and Studio records remain valid. Map limits apply to new map creation. Monthly traffic figures are estimates only. Plan requests do not collect payments.

The home and help tours run locally in the browser. Use Next step with reduced motion. In Admin, Reviews lets you approve, reject or hold individual submissions. An approved review appears on the next homepage load after the public cache refreshes. Keep customer data, service tokens and administrator settings out of public builds. The published catalogue and generated search metadata come from lib/plans.js and scripts/seo.js. Confirm public contact details, legal disclosures, brand permissions, a commercial hosting plan and payment verification before selling subscriptions.

Sign in to [the dashboard](https://revolvermaps-live-mk.vercel.app/admin) as **Mike** with the latest password and ADMIN_SETUP_KEY in the separate private file. Change the password and keep the key for future logins. Never share the private file. For email reports, enter a Resend sending key and a verified sender, check the recipient, enable email and save. No additional deploy hook is needed for the Codex schedule. Use the dashboard confirmation once reconstruction is complete to require review of future proposals.

The live preview uses private Vercel Blob for accounts, saved maps, admin settings and decisions. It limits trial registrations to 100. Live visitor counters run in JavaScript memory on each server and may reset or differ between instances. Plan for shared analytics storage and load testing before scaling. The half-hour development schedule lives in the original local Codex workspace and depends on connectivity, available credits and permissions. It does not travel with the ZIP. Keep paid commercial use off Hobby.

See [Blob allowances](https://vercel.com/docs/vercel-blob/usage-and-pricing), [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines) and [Resend pricing](https://resend.com/pricing). At 48 emails per day, a 30-day month uses 1,440 sends. Live views can poll about 12 times per minute in addition to the initial visit. No paid geolocation API is configured.

## Preview on this computer

Use **Start preview.cmd** in the extracted project on Windows with Node.js 24. Keep the console open. Open the [homepage](http://127.0.0.1:4182/). Use **My account** to register a temporary account with a throwaway password and sign in to save personal widget codes. Visitors can see the globe without an account.

For an investor walkthrough, open the [live visitor screen](http://127.0.0.1:4182/demo.html), select **Open example site**, choose a city and load the widget. Return to the presentation tab to see the visit. The second site runs on port 4183. Each session has its own link. Local visits have no automatic location, so the volunteer selects one or joins without a marker. The offline Preview.html uses sample data only.

For phones, run `npm run demo` on a trusted Wi-Fi network and open [the presentation](http://127.0.0.1:4173/demo.html). This opens local HTTP ports 4173 and 4174 on all interfaces. Use a test account only. The QR link requires a reachable LAN address and a network that allows devices to communicate. Set DEMO_HOST to the computer's LAN IPv4 if it chooses the wrong interface. Stop the demo with Ctrl+C.

The preview rebuilds every 30 minutes while this process runs. Refresh after a build. It saves the stage in `dist/build.json`, unlocks up to 12 prewritten features, then keeps rebuilding the same feature set. Admin, AI and outbound email are disabled in this mode. The local and production schedules are independent.

## Local hosting without Blob or Redis

The server uses temporary JavaScript memory for new visits and test accounts when Redis is absent. Each process has separate memory. On [Vercel Functions](https://vercel.com/docs/functions), a restart or routing to a different instance can lose a session or show different totals. For a consistent demonstration without a database, use the local server. Temporary maps expire after 12 hours of inactivity and memory holds up to 200 maps and 100 locations per map. Switching to Redis starts fresh. Connect storage before relying on sign-ins, persistent totals, admin or hosted upgrades.

## Optional alternative deployment with Redis and GitHub Actions

The remaining deployment instructions describe a separate installation. The live Blob project does not use this workflow. Keep it disabled on the current project. Migrating accounts or analytics would require separate work.

## 1. Deploy the project

1. Extract `RevolverMaps.zip` and commit its contents to a private GitHub repository. Include `.github/workflows/rebuild.yml`. Keep `Mike-private.env` separate from the repository and the website. Save it in a secure location.
2. Import the repository into Vercel. Choose **Other**, Node.js 24 and the folder containing `vercel.json` as the root. The build runs `npm run build` and serves `dist`. An initial deployment without credentials uses temporary memory.
3. Connect a dedicated **Upstash Redis** database to Production. Confirm that Vercel has `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, or `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Use a read/write token. Keep production credentials out of untrusted preview deployments.
4. For a new Redis deployment, create fresh values for `ADMIN_SETUP_KEY` and `CRON_SECRET` with a password manager, using at least 32 random bytes each encoded as hex. Set a unique temporary `ADMIN_INITIAL_PASSWORD` and the recipient `REPORT_TO`. Save these privately and add them to Vercel's **Production** environment variables. Keep existing secrets unchanged on installations with saved settings. Also set `SITE_URL` to your canonical HTTPS site address, for example `https://example.vercel.app` without a trailing slash. Use a public production address that serves `/build.json` directly without a login or redirect. Redeploy.
5. Open `/admin` on that address. Sign in as **Mike** using `ADMIN_INITIAL_PASSWORD` and `ADMIN_SETUP_KEY` from your private file. Choose a new password of at least 12 characters on the same form. Remove `ADMIN_INITIAL_PASSWORD` from Vercel after activation. **Keep ADMIN_SETUP_KEY** because it also encrypts your saved service settings. The initial password alone cannot open the dashboard.

## 2. Enable upgrades and emails

1. In Vercel project settings, create a [Deploy Hook](https://vercel.com/docs/deploy-hooks) for your production Git branch. Treat the hook URL as a secret.
2. In Resend, verify a sending domain and create a sending API key. See [email setup](https://resend.com/docs/api-reference/emails/send-email).
3. In `/admin` open **Service keys, pricing and automation**. Paste the deploy hook, Resend key and verified sender email address. Confirm the private recipient from your environment file. Leave the optional public contact blank to keep your address private. Enable half-hourly rebuilds and emails. Save.
4. Optional ongoing development uses your OpenAI API key. Select a model that supports the Responses API and structured outputs, enter a development focus and enable AI development across the public website. Keep secrets out of the focus field. Treat public source files, development instructions and revision context as material that can be sent to the model provider. Review costs before enabling.
5. Set the public price and plan description. The default is **Free**. They appear after the next deployment. Pricing is informational. No payment processing is included.

## 3. Start one scheduler

**Default · GitHub Actions.** In the repository, open **Settings → Secrets and variables → Actions**. Add a repository **variable** named `SITE_URL` with the same HTTPS address and a repository **secret** named `CRON_SECRET` with the value from the private file. Enable Actions. On the default branch, the included workflow requests a production rebuild at minutes 07 and 37 of each hour UTC. The first run is the next scheduled slot. [GitHub scheduling](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) can be delayed or skipped during heavy load.

**Alternative · Vercel Pro or higher.** Leave the GitHub Actions variable unset. Run `npm run vercel-cron` locally, commit the changed `vercel.json` and deploy it to production. This configures the same half-hour schedule via [Vercel Cron](https://vercel.com/docs/cron-jobs/usage-and-pricing). Vercel's Hobby cron frequency is limited to daily runs. Keep `CRON_SECRET` in Vercel.

**Check the first cycle.** With GitHub Actions you can select **Rebuild RevolverMaps → Run workflow** for an immediate test. This triggers a real build and report. Only one request per UTC half-hour is accepted. In the dashboard look under **Builds and emails**. “Live” means the public build ID changed. “Accepted” means Resend accepted the message. Check the inbox separately. If verification times out, inspect Vercel deployments and `/build.json`. Reload the dashboard after a new build to see newly unlocked features.

At full cadence expect about 48 builds and emails per day, plus optional model requests. Check your plans, spending limits, deployment quotas and Actions minutes. To pause, uncheck the rebuild option and save. Disable the scheduler as well to stop scheduled invocations.

## What changes over time

Production starts with six statistics tools. The scheduled updater adds one of 12 prepared changes per cycle, covering the landing page, widget size, labels, viewpoint, lighting, colors, location markers, gallery, mobile layout, help, tools and history. With optional AI enabled it can also change text, layout, links and styling on the public pages using a validated set of rules. It works from reference observations. It has no automatic visual comparison with the archive.

After all milestones, compare the live site with the archive. In **Website development**, use **Confirm replica complete** only when satisfied. This permanently switches development to review. Further AI proposals can edit public HTML, CSS and JavaScript, including widget source. Read each diff and test any proposed code before approval. Syntax checks cannot establish safety or accuracy. A pending proposal waits for your decision. Approvals and rollbacks take effect on rebuild. The scheduler can run without a new proposal. It cannot guarantee improvements on every run or an exact historical match.

Revisions live in Redis. They are applied to the original source at build time and do not create Git commits. Back up Redis and periodically merge reviewed changes into your repository before reaching the revision size limit. Keep the base source compatible with pending edits. The updater cannot edit backend or admin code.

## Tracking and capacity

Sign in, choose a widget in the gallery and paste its code into the site's HTML. Use its saved ID to share counts across pages. A new ID starts a separate counter. Widget loads count as visits, including reloads and potentially bots. Statistics views only read counts. Vercel geography is approximate. Missing coordinates still count. Each globe shows a few non-overlapping flags for visible locations. The demo updates roughly every two seconds, normal visible widgets about every five seconds. Network delays and caching may affect freshness. The iframe exposes its latest JavaScript snapshot via `window.RM.live.get(id)` and `rm:visits` events inside its own origin.

With Redis, a map retains up to 500 recent locations. Counts for evicted locations restart when they reappear. Map data expires after 365 days of inactivity. The dashboard lists active widget IDs, counts, reported hostnames, location summaries and recent build reports. Hostnames can be missing or inaccurate. The service does not provide a verified unique-person count.

A simulated increment reached 10 million cumulative visits. Production throughput and latency have not been load tested. Monitor Redis commands, function volume, data transfer and cache hits. Configure rate limits for public write endpoints before launch. Public widget IDs are visible and counts can be inflated. Keep backups of Redis and the encryption key.

## Local checks and credits

Run `npm test` and `npm run dev` with Node.js 24. Open `http://127.0.0.1:4173/`. Local development reads environment variables from the shell. The demo launcher strips service credentials.

This is an independent reconstruction based on the [October 2024 homepage](https://web.archive.org/web/20241002032830/https://www.revolvermaps.com/) and [July 2024 archive](https://web.archive.org/web/20240701233631/https://www.revolvermaps.com/). Layout, wording and widget behavior can differ. The previous service's database and backend are unavailable. Old embed codes need replacement. The archived wordmark and original design are credited to Karma Implementor. Confirm permission for public branding or replace the wordmark and name before launch. Review the site's privacy and operator information for your deployment.

Earth imagery comes from [NASA Blue Marble](https://svs.gsfc.nasa.gov/2915/). Country flags come from [flag-icons](https://github.com/lipis/flag-icons), with the MIT license in `site/flags/LICENSE`.

Raleway, Montserrat and Poppins are bundled locally via Fontsource with licenses in `site/fonts/`. QR generation uses Kazuhiko Arase's qrcode-generator under the MIT license in `site/qrcode-LICENSE.txt`. The city selector uses IANA time zone data from zone.tab.
