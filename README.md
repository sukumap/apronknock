# ApronKnock

Busy people book a cook who comes to their home and prepares food that keeps for a day or two. One code base makes the iPhone app, the Android app and the website, and a small server keeps the accounts, visits and messages.

The name ApronKnock is still on trial: apronknock.com was still free on December 31, 2026 but has not been bought, and nobody has searched the US trademark database yet. To change it, edit `APP_NAME` in `shared/index.ts` and `app/app.json`. `com.example.apronknock` is a placeholder. Replace it before the first store upload, because it can never change after that.

## Try it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer.

```
npm install
npm run seed     # adds made-up people to try it with
npm start        # builds the website and starts the server
```

Open http://localhost:3000. Every sample account uses the password `try-the-app-2027`:

| Sign in as | To see |
| --- | --- |
| `sam@example.com` | A client looking for a cook |
| `rosa@example.com` | An approved cook |
| `noor@example.com` | A new cook who still needs approval |
| `team@example.com` | The team page, where cooks are approved and reports are read |

To follow one visit from both sides, sign in as Sam in one window and as Rosa in a private window. To start again, stop the server and delete the `data` folder.

If you made your sample accounts before the dishes had photos, run `npm run seed` again. It adds the photos and leaves your accounts and visits alone.

### On your phone

1. Install the Expo Go app, and put the phone on the same Wi-Fi as your computer.
2. Run `npm run server` in one terminal and `npm run app` in another.
3. Scan the code that appears.

## How a visit works

1. The client offers up to three of the cook's open times and answers the allergy question.
2. The cook picks one, suggests another, or declines.
3. They agree the dishes, with messages alongside.
4. They agree who brings what. The client has the ingredients by default, and the pair can move any item.
5. The client books. Only then does the cook see the street address.
6. Both tick off their checklists, and the cook finishes the visit.

If anything changes after someone has agreed, both have to agree again.

A cook stays hidden from clients until the profile, food certificate, interview, consent and background check are all done. The check has to be repeated every year.

Most of the rules (visit length, start times, days ahead, who brings which utensil, the checklists) are at the top of [`shared/index.ts`](shared/index.ts).

## Food photos

Cooks add a photo of each dish on their Profile page. The app makes it smaller first, and the server removes hidden details such as where it was taken. The photos are kept in the database.

The photos on the home page and for the sample cooks are in `app/assets/dishes`. They come from Wikimedia Commons under licences that allow business use. Some of those licences ask for credit, so keep the Photo credits page (the list is in [`shared/credits.ts`](shared/credits.ts)) for as long as you use the photos.

## Before real people use it

These need a decision, an account or a lawyer, so they are not in this version:

- **Payment.** The app shows the price but takes no money.
- **Background checks.** Order them in the screening company's own dashboard. The team page records only the outcome.
- **Consent wording.** The text in `app/src/app/consent.tsx` is a draft. A lawyer has to replace it.
- **Email and phone alerts.** People see new messages when they open the app. There is also no "forgot password" email yet.
- **Privacy policy and terms.** Both app stores ask for a privacy policy.
- **Food licence and insurance questions** for each state where you launch.

## Putting it online

Run one copy of the server behind HTTPS, with a disk that is backed up:

| Setting | What it does |
| --- | --- |
| `NODE_ENV=production` | Turns off development access and blocks the sample accounts |
| `PORT` | Defaults to 3000 |
| `DATABASE` | Path of the database file. Defaults to `data/app.db` |
| `TRUST_PROXY=1` | Set this only when a proxy you control is in front |

Create the first team account with `ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run admin`. Never run `npm run seed` there.

The database is SQLite, which suits a first launch on one server. Moving to several servers means moving to PostgreSQL.

For the app stores you need an [Apple developer account](https://developer.apple.com/programs/) and a [Google Play account](https://play.google.com/console/signup). Change the identifiers in `app/app.json`, set `EXPO_PUBLIC_API_URL` to your server's address, and build with [EAS](https://docs.expo.dev/build/introduction/).

## Tests

| Command | What it checks |
| --- | --- |
| `npm test` | The server's rules, and the phone screens with iOS and Android settings |
| `npm run build:web && npm run test:web` | Two people making a booking in real browsers, and a cook joining. First run `npx playwright install chromium` |
| `npm run bundle:native` | That the iOS and Android code packages |
| `npm run typecheck` | Types |

## Where things are

- `app/src/app`: one file per screen
- `app/src/components`: shared pieces, with the visit steps in `visit/`
- `server/src/bookings.ts`: every rule about visits
- `server/src/app.ts`: the API
- `shared/index.ts`: rules and types used by both
