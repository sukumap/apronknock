# ApronKnock

Busy people book a cook who comes to their home and prepares food that keeps for a day or two. One code base makes the iPhone app, the Android app and the website, and a small server keeps the accounts, visits and messages.

The name ApronKnock is still on trial: apronknock.com belongs to the project since December 31, 2026, but nobody has searched the US trademark database yet. To change it, edit `APP_NAME` in `shared/index.ts` and `app/app.json`. `com.example.apronknock` is a placeholder. Replace it before the first store upload, because it can never change after that.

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
| `team@example.com` | The team page, with the numbers, approvals, reviews, payments, the waitlist and the history |

Signed-in people skip the home page. Sign out to see it.

To follow one visit from both sides, sign in as Sam in one window and as Rosa in a private window. To start again, stop the server and delete the `data` folder.

If you made your sample accounts with an older version, run `npm run seed` again. It adds the newer sample cooks, photos and reviews, and leaves your own accounts and visits alone.

### On your phone

1. Install the Expo Go app, and put the phone on the same Wi-Fi as your computer.
2. Run `npm run server` in one terminal and `npm run app` in another.
3. Scan the code that appears.

## How a visit works

1. The client offers up to three of the cook's open times and answers the allergy question.
2. The cook picks one, suggests another, or declines.
3. They agree the dishes, with messages alongside. The client can pick from the cook’s menu in the first request.
4. They agree who brings what. The client has the ingredients by default, and the pair can move any item.
5. The client chooses how to pay and books. Only then does the cook see the street address.
6. Both tick off their checklists, and the cook finishes the visit. The client is charged, and can review the cook.

A client who cancels a booked visit late pays part of it to the cook, and can leave a tip after a finished visit. A request that nobody answers closes by itself, and both people hear about it.

A visit is 2, 3 or 4 hours. A request can go to up to three cooks, and the first to accept gets it. After booking, the client can ask for the same visit every week or every two weeks.

Either person can ask to move a visit to another of the cook's open times. It moves when the other agrees.

If anything changes after someone has agreed, both have to agree again.

A cook stays hidden from clients until the profile, food certificate, interview, consent and background check are all done. The check has to be repeated every year.

Most of the rules (visit length, start times, days ahead, who brings which utensil, the checklists) are at the top of [`shared/index.ts`](shared/index.ts).

## When things change, and what people can see

**When a cook cancels a booked visit.** Up to six cooks nearby who are free at that time and make at least one of the dishes are asked at once, if there are three hours or more to go (`server/src/replace.ts`). They see the town, time, dishes and whether there are allergies, not who the client is. The client sees each offer with its price and says yes or no. Nothing is booked before that: the new cook first checks the allergies and the list. The client pays the new cook's price. Whether the business should cover a difference isn't decided.

**Notes and feedback from cooks.** A cook's notes about a kitchen are only for that cook, and the feedback on a visit is only for the team. Neither is in the client's copy of their data, which says so. A lawyer should check that, because some state privacy laws let people ask for what is written about them.

**A copy of my data.** Clients and cooks can download one file with what the app holds about them, on the account page, after giving their password (`server/src/mydata.ts`). When you add a table with personal data, add it there and in `leave.ts`.

**Busy days.** `npm run busy-day` starts its own server with 300 made-up cooks and 1,000 clients in a temporary folder, and pretends that 300 people use it at once. It never touches your data. On January 1, 2027, 50 people who never stopped tapping waited less than 0.1 seconds, and with 300 of them 95 of 100 answers came within about half a second, with a few waits of around five seconds. That was on a cloud computer, so run it again on the real server. `npm run busy-day -- 500 60` tries 500 people for a minute.

## The team page

- **Money back.** Under Payments, the team can cancel a late fee that wasn't paid, or give back all or part of a visit, late fee or tip. It works in practice mode. The money always comes off the cook's pay (decided on January 1, 2027), off the next pay if the cook was already paid. When a client gets money back isn't decided, so the team looks at each case. **A lawyer has to check the rule before real money moves**, because what may be taken from pay, and how cooks agree to it, depends on the state and on whether cooks count as contractors. The app tells cooks the rule on the pages about cooking with us, in the questions, the terms and their earnings (`REFUND_RULE`). The reasons are in `shared/payments.ts`. A payment company has to fill in `refund` next to `charge` in `server/src/payments.ts`, and getting money back from a cook who was already paid out depends on that company.
- **Second sign-in code.** Each team member can turn it on under Account, with any app that shows six-digit codes. On a live server the team page stays closed until they do. On your own computer it is optional, so the sample team account works with its password alone.
- **Lost phone.** A backup code signs the person in once. Without those, whoever runs the server types `npm run admin lost-phone their@email`. That removes the second code and signs the person out everywhere, and the History shows it.
- **History.** Who approved or paused a cook, decided about a review, gave money back or changed a second code, and when. Nobody can change or delete a line in the app. It starts on the day a server gets this version. Give each team member their own account, or it can't say who it was.
- **Pausing a cook.** The cook then can't see addresses, write to clients or take visits. The Cooks tab lists the clients who have a booked visit, so that somebody writes to them.

## The menu

Each cook chooses the cuisines they are comfortable with. Clients then see every dish of those cuisines, plus the cook’s own dishes. To add a dish, add a line to `shared/menu.ts`, a photo with the same name in `app/assets/dishes` (JPEG, 4:3), and its credit in `shared/credits.ts`. A test checks that nothing is missing.

Ready-made sets of dishes are in `shared/ideas.ts`. The reheating steps on the storage labels are in `shared/labels.ts`.

The shopping list follows the aisles of a store. The words for each aisle are in `shared/aisles.ts`. Ideas for things a store didn’t have are in `shared/swaps.ts`. They are common kitchen swaps written by hand, so have a cook read them. Sending the list straight to a grocery service needs an agreement with it, so for now people copy it into their store’s app.

## What a visit costs the cook

The cook sees an estimate with each request: the drive, tolls or parking, self-employment tax, and what is left for each hour. The rules are in `shared/costs.ts`.

- **Every January, update the IRS mileage rate there.** It is 76.5 cents a mile for 2027. Each cook can use their own number.
- Distances go from the middle of one ZIP code to the middle of the other, in a straight line, plus 30% for the roads. The driving time is a guess from that.
- The weather comes from the US National Weather Service, for about a week ahead. It is free and needs no key. Set `WEATHER=off` to leave it out. On 2027-01-01 it was compared with the real forecast once, and it matched.
- The extra driving time in bad weather is a guess, at the top of `trouble` in `server/src/weather.ts`.

ZIP code places are in `server/src/zips.txt`, from the US Census Bureau’s 2022 list (public data), taken from the npm package `us-zips` (MIT licence, © 2021 Blake Knight). ZIP codes that only have PO boxes are missing.

## Allergy warnings

`shared/avoid.ts` compares the names of dishes and ingredients with what the client avoids: the nine major US allergens, and the client's own words. Both people see a warning and have to say yes a second time before they ask for, suggest or agree to such a dish, and before they agree to the list. Visits that were agreed earlier show the warning too.

It is a word list, so it can miss things, and the screens say that no warning doesn't mean a dish is safe. Add words to it when a cook or a client finds a gap. Before real people rely on it, ask someone who knows food allergies to go through the list.

## Food photos

Cooks add a photo of each dish on their Profile page. The app makes it smaller first, and the server removes hidden details such as where it was taken. The photos are kept in the database.

The logo is an apron hanging on a front door. The drawings are in `app/assets/logo`. `mark-small.svg` is a simpler one for the browser tab, without the neck loop, because the full logo looks like a padlock at that size. The app draws the logo in `app/src/components/Mark.tsx`. The icons are `icon.png`, `icon-foreground.png` (Android and the opening screen) and `favicon.png` in `app/assets`, and `apple-touch-icon.png` in `app/public`.

The photos for the shared menu are in `app/assets/dishes`. They come from Wikimedia Commons and Flickr (found through Google’s Open Images collection) under licences that allow business use. Some of those licences ask for credit, so keep the Photo credits page (the list is in [`shared/credits.ts`](shared/credits.ts)) for as long as you use the photos.

## Before real people use it

These need a decision, an account or a lawyer, so they are not in this version:

- **Payment.** The payment pages work in practice mode, and no real money moves. A live server (`NODE_ENV=production`) turns them off until a payment company is connected in `server/src/payments.ts`. **The late-cancellation rule (50% of the cook's price within 24 hours) is an example.** Change `LATE_CANCEL_HOURS` and `LATE_CANCEL_PERCENT` in `shared/payments.ts`, and set `LATE_CANCEL_IS_EXAMPLE` to false when it is decided. Decide on the company, the service fee, when clients get money back (see “Money back” above), a lawyer's check of taking refunds off a cook's pay, who pays the card fee on tips, and how cooks are paid. The current rules are guesses at the top of `shared/payments.ts`.
- **Reviews.** A review shows straight away. Cooks can answer it in public or ask the team to look at it, and the team page can hide it for a reason from `shared/reviews.ts`. That list follows the US rule on consumer reviews (16 CFR 465.7), which doesn't let a business hide reviews for being negative. Decide who looks at the Reviews tab, and have a lawyer check the list.
- **Questions and answers.** `app/src/app/faq.tsx` says that insurance and licences aren’t settled. Update it when they are.
- **Background checks.** Order them in the screening company's own dashboard. The team page records only the outcome.
- **Consent wording.** The text in `app/src/app/consent.tsx` is a draft. A lawyer has to replace it.
- **Email alerts.** They work in practice mode: the Account page lists what would have been sent. To send them for real, choose an email company, get a domain for the sending address, pass a `mailer` (see `server/src/email.ts`) to the app in `server/src/main.ts`, and set `PUBLIC_URL` to the address of the website so that the links work. US rules for commercial email also need a postal address if you ever send promotions.
- **A reward for inviting friends.** People have a personal link, and the app counts who joined. There is no reward yet. Decide on one, then say so in `app/src/app/invite.tsx`.
- **Visit lengths.** How many dishes fit into 2, 3 or 4 hours, and how many meals come out of it, are guesses in `LENGTHS` in `shared/index.ts`. Ask the first cooks.
- **Phone alerts.** They work in practice mode: the Alerts page lists what each person would have seen on their phone, with reminders a day and two hours before a visit. A browser can already show them while the website is open in a tab. Real ones need the apps in the app stores, then something that sends the rows with `phone=1` from the `notices` table (see `tell` in `server/src/email.ts`).
- **Forgot password.** The steps work in practice mode: on your own computer the page shows the link that would be emailed. A live server never shows the link, so people can't get a new password there until an email company is connected.
- **Contact address.** The Contact page shows `CONTACT_EMAIL` from `shared/index.ts`. That address only receives mail. Set up sending from it, or replies will come from the personal address of whoever answers.
- **The waitlist.** People without a cook nearby can leave their email. The team page lists them by state. Nothing is sent by itself, so write to them when cooks start there.
- **Privacy policy and terms.** `app/src/app/privacy.tsx` and `terms.tsx` are drafts that say how the app works. A lawyer has to replace them. Both app stores ask for a privacy policy.
- **Food licence and insurance questions** for each state where you launch.

## Putting it online

Run one copy of the server behind HTTPS, with a disk that is backed up:

| Setting | What it does |
| --- | --- |
| `NODE_ENV=production` | Turns off development access and blocks the sample accounts |
| `PORT` | Defaults to 3000 |
| `DATABASE` | Path of the database file. Defaults to `data/app.db` |
| `PUBLIC_URL` | The address of the website, such as `https://example.com`. Links in emails and the pictures in shared links use it |
| `TEST_SITE=1` | Keeps everyone out who doesn't have the access code. `render.yaml` turns it on |
| `TEST_CODE` | The access code for a test site, at least 10 characters. Without one, nobody gets in |
| `TRUST_PROXY=1` | Set this only when a proxy you control is in front |

Create the first team account with `ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run admin`, then sign in and turn on the second sign-in code straight away. Run it again to set a new password, which doesn't remove the code. Never run `npm run seed` there.

### With Render

[Render](https://render.com) runs the server for you. `render.yaml` holds all the settings. The smallest server and a 1 GB disk cost about $7.25 a month (checked on January 1, 2027).

It starts as a test site: each browser asks once for an access code, and everyone else sees only that question. The phone apps can't enter the code, so test in the phone's browser.

1. Create a Render account, and sign in with GitHub so that Render can see this repository.
2. Choose New, then Blueprint, and pick `apronknock`. When it asks for `TEST_CODE`, make up an access code of at least 10 characters, and add a card. To change the code later, edit it under Environment.
3. Wait until it says Live. The address ends in `onrender.com`.
4. Open the service’s Shell and create the team account: `ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long password' npm run admin`. Then sign in and turn on the second sign-in code.
5. To use your own domain, add it under Settings, Custom Domains, and copy the records it shows to the place where you bought the domain.
6. Once the domain opens the website, add `PUBLIC_URL` with `https://apronknock.com` under Environment. Until then, search engines are told to stay away.

7. To open the website to everyone, set `TEST_SITE` to `'0'` in `render.yaml`. First read “Before real people use it” above, and remove the test accounts.

Every push to `main` goes live by itself once the checks on GitHub have passed. The website is away for a moment each time, because a server with a disk can’t overlap with its replacement.

On a live server payments are off, no email is sent, and nobody can replace a forgotten password until those companies are connected.

### Copies of the data

The server makes a complete copy of the database every day in the `backups` folder next to it, and keeps the last 14. To go back to one, run `npm run restore` to see the dates, `npm run restore 2027-01-31` to choose one, and restart the server. What was there before is kept as `before-restore.db`.

These copies are on the same disk. Render also keeps a picture of the whole disk for seven days. Download a copy to another place now and then, and treat it like the addresses and allergies inside it.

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
