# CyberFest 2027

CyberFest 2027 is a cybersecurity conclave hosted by the Digital Defence Club at CBIT, Hyderabad on 29–30 January 2027. The site includes CTF, Hackathon, workshops, the agenda, prizes, and registration information.

## Clone and run the website

Install Git and Node.js 22 LTS, then run:

```sh
git clone https://github.com/Kritt29/cf-2027.git
cd cf-2027
node tools/serve.mjs
```

Open [CyberFest locally](http://127.0.0.1:5174/). The site files come ready to serve. The basic preview needs no package install or Firebase account. Internet access is needed for the CDN assets. If port 5174 is busy, run `node tools/serve.mjs 4193` and open port 4193 instead. Press Ctrl+C to stop the server.

## Try registration locally

For a full registration test, also install Java 21 or newer and confirm that `java -version` works in your terminal. Use the same cloned folder and run:

```sh
npm --prefix functions ci
npx --yes firebase-tools@15.37.0 emulators:start --project demo-cyberfest-2027 --only functions,firestore
```

The first run downloads the local emulator and needs internet access. No Firebase login, credentials, or live project setup are needed. Keep this terminal open. Once it says **All emulators ready**, open a second terminal in the same folder:

```sh
node tools/seed-registration.mjs
node tools/serve.mjs 4194 --registration
```

Open [the full local preview](http://127.0.0.1:4194/) or go directly to [registration](http://127.0.0.1:4194/registration/). Use made-up participant details and an unused 12-digit transaction reference (UTR ID) such as `012345678901`. The test QR cannot take payments. Review test registrations in the [Firestore emulator](http://127.0.0.1:4407/firestore). Emulator data is temporary. Run the seed command again after restarting it.

On Windows, if PowerShell blocks the npm scripts, use `npm.cmd` and `npx.cmd` in the commands above. If registration reports a connection error, check that the emulator is still running and that you opened port **4194**.

### Use the shared Firebase staging backend

Once the free Render service is live, copy `.env.example` to `.env` in the repository root and set `REGISTRATION_API_URL` to its HTTPS URL ending in `/api/registration`. Run `node tools/serve.mjs 4194 --registration` and open [registration](http://127.0.0.1:4194/registration/). Teammates only need the staging URL. An empty value uses the emulator.

### Set up the free cloud preview

1. Use a dedicated Firebase project on Spark with a Cloud Firestore database. Keep direct database access denied by the project's rules. In a new staging project, use the deny-all rules in `firestore.rules`.
2. Create a dedicated Google Cloud service account for the web service with the **Cloud Datastore User** role on that staging project. The service account file belongs in Render's Secret Files under `firestore-service-account.json`.
3. In Render, connect the repository and create the **Free** web service using `render.yaml`. Set `FIREBASE_PROJECT_ID` to the staging project ID. Keep the Render account without a payment method and Firebase on Spark. The Render service serves the website and registration API together.
4. In the staging Firestore console, set Boolean `enabled` to `true` on `publicConfig/payment`. The service defaults to test mode and supplies the test QR. Use synthetic data for verification.

The Free Render service can take about a minute to wake after idle. Open its site first and retry the registration request if the service is waking up. Registrations are stored in Firestore across host restarts. Render and Firestore can stop serving requests if their free quotas are reached.

### Export registration data

An organiser with Firestore read access and Google Application Default Credentials can run:

```sh
node functions/export-registrations.mjs <firebase-project-id> <path-outside-site>/registrations.csv
```

The CSV contains one row per member. Team and payment fields repeat, so use the registration reference to count each team and its fee once. Import the phone and UTR columns as text to preserve leading zeros. Keep the file within the organiser team.

For the local emulator, set `FIRESTORE_EMULATOR_HOST` to `127.0.0.1:8180` and pass `demo-cyberfest-2027` as the project ID. Use `$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8180'` in PowerShell or `export FIRESTORE_EMULATOR_HOST=127.0.0.1:8180` in Bash.

### Payment setup for launch

- Select the event's Firebase project before publishing. Review the function and apply the private collection rules for `registrations` and `paymentReferences` alongside the project's existing rules. This repo's deny-all rules are for the dedicated emulator.
- The Render web service exposes `/api/registration` on the same origin as the site. Keep real registration disabled until the production route, abuse protection, and payment reconciliation have been verified.
- In production Firestore, set `publicConfig/payment` with `enabled` (Boolean), `payeeName` (String) and `qrImageUrl` (String). A QR placed in the site's `assets/` can use a path such as `/assets/payment-qr.png`. Use a new filename each time the QR changes. The form reads these settings at runtime, and the team can refresh them on the payment step.
- The server saves one reference per team payment and leaves it pending verification. Organisers must reconcile the reference and amount against the receiving payment account before confirming the team. Restrict access to those records to designated organisers.

## Make changes

- Edit templates, styles, and behavior in `src/`. Schedule lives in `src/Schedule.html`, `src/Schedule.css`, and `src/Schedule.js`.
- Edit the registration screen in `registration/`. Shared validation lives in `functions/registration-rules.js`.
- Run `node tools/build.mjs` to regenerate `index.html`, the scripts in `app/`, and the browser copy of the registration rules.
- Refresh the preview and commit the source and generated files together. No dependency install or build is needed to serve a fresh clone.

Vercel serves the repository root using the existing static configuration. See [DEPLOY.md](DEPLOY.md) for the preview and release workflow.
