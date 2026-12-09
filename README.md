# CyberFest 2027

CyberFest 2027 is a cybersecurity conclave hosted by the Digital Defence Club at CBIT, Hyderabad on 29–30 January 2027. The site includes CTF, Hackathon, workshops, the agenda, prizes, and registration information.

## Clone and run the website

Install Git and Node.js 22 LTS, then run:

```sh
git clone https://github.com/Kritt29/cf-2027.git
cd cf-2027
npm start
```

Open [CyberFest locally](http://127.0.0.1:5174/). The site files come ready to serve. The basic preview needs no package install or Firebase account. Internet access is needed for the CDN assets. If port 5174 is busy, run `npm start -- 4193` and open port 4193 instead. Press Ctrl+C to stop the server.

## Try registration locally

For a full registration test, also install Java 21 or newer and confirm that `java -version` works in your terminal. Use the same cloned folder and run:

```sh
npm --prefix functions ci
npx --yes firebase-tools@15.37.0 emulators:start --project demo-cyberfest-2027 --only functions,firestore
```

The first run downloads the local emulator and needs internet access. No Firebase login, credentials, or live project setup are needed. Keep this terminal open. Once it says **All emulators ready**, open a second terminal in the same folder:

```sh
node tools/seed-registration.mjs
npm run dev:registration
```

Open [the full local preview](http://127.0.0.1:4194/) or go directly to [registration](http://127.0.0.1:4194/registration/). Use made-up participant details and an unused 12-digit transaction reference (UTR ID) such as `012345678901`. The test QR cannot take payments. Review test registrations in the [Firestore emulator](http://127.0.0.1:4407/firestore). Emulator data is temporary. Run the seed command again after restarting it.

On Windows, if PowerShell blocks the npm scripts, use `npm.cmd` and `npx.cmd` in the commands above. If registration reports a connection error, check that the emulator is still running and that you opened port **4194**.

### Payment setup for launch

- Select the event's Firebase project before publishing. Review the function and apply the private collection rules for `registrations` and `paymentReferences` alongside the project's existing rules. This repo's deny-all rules are for the dedicated emulator.
- Route the site's same-origin `/api/registration` to the deployed registration HTTPS function and preserve the query string. Keep registration disabled until the route, production abuse protection, and payment reconciliation have been verified.
- In Firestore, `publicConfig/payment` holds `enabled` (Boolean), `payeeName` (String) and `qrImageUrl` (String). To rotate a site-hosted QR, replace `assets/registration-qr.jpg` with the verified image and run `node tools/build.mjs`. Publish the generated image at the printed, versioned URL first. Verify the served image and payee, then switch `qrImageUrl` to that URL. Keep prior versioned files available for rollback. If you use Firebase Storage, use a new object name for each revision. Existing browsers may still have the original unversioned URL cached for a year.
- The server saves one reference per team payment and leaves it pending verification. Organisers must reconcile the reference and amount against the receiving payment account before confirming the team. Restrict access to those records to designated organisers.

## Make changes

- Edit templates, styles, and behavior in `src/`. Schedule lives in `src/Schedule.html`, `src/Schedule.css`, and `src/Schedule.js`.
- Edit the registration screen in `registration/`. Shared validation lives in `functions/registration-rules.js`.
- Run `node tools/build.mjs` to regenerate `index.html`, the scripts in `app/`, and the browser copy of the registration rules.
- Refresh the preview and commit the source and generated files together. No dependency install or build is needed to serve a fresh clone.

Vercel serves the repository root using the existing static configuration. See [DEPLOY.md](DEPLOY.md) for the preview and release workflow.
