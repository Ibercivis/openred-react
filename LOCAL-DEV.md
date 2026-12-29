# Running the OpenRed React app locally

Against the local API and its seeded sample data — **not** against production.

This is on the `federation` branch. Note that this repository's default branch is `master`, not
`main`, so the branch was cut from `origin/master`.

## Before anything else: the dev server used to point at production

`package.json` carried `"proxy": "https://api.open-red.es"`. CRA's `proxy` key is a literal string
with no way to read the environment, so `npm start` with no configuration sent **every** API call —
sign-ins and writes included — to the live service, and said nothing about it.

That key is gone. `src/setupProxy.js` does the job instead, because it is a function and can be
configured:

```js
const API_TARGET = process.env.OPENRED_API_PROXY || 'http://localhost:8020';
```

So the default is now the local API, reaching anything else takes an explicit environment variable,
and the dev server prints which target it is using on startup — with a warning if that target is not
a local address. The pre-existing SDGSAT tile proxy in the same file is untouched.

## Two variables name the API, and they are not interchangeable

| | read by | matters during | unset |
|---|---|---|---|
| `OPENRED_API_PROXY` | `src/setupProxy.js` | `npm start` | `http://localhost:8020` |
| `REACT_APP_API_URL` | `src/config/api.ts` | `npm run build`, `npm test` | `https://api.open-red.es` |

`REACT_APP_API_URL` used to be read by nothing at all. It sat in `.env.example`, in the README and
in `CORS_SOLUTION.md` looking like the way to point the app at another API, while `src/services/api.ts`
and `src/hooks/useProjects.ts` each hardcoded the production host behind a copy of the same
`NODE_ENV` ternary. Those three copies are now one module, `src/config/api.ts`, and it reads the key.
A build that sets nothing behaves exactly as it did before.

**The trap worth knowing:** Create React App reads `.env` during `npm run build`, not only during
`npm start`. So a `REACT_APP_API_URL=http://localhost:8020` left in your `.env` is baked into a
production bundle, which then calls localhost from whatever server it is deployed to. `.env.example`
therefore ships that key **commented out**, and a build that needs a non-default API should pass it
for that build only:

```sh
REACT_APP_API_URL=https://api.example.org npm run build
```

Development never reads it: there the baseURL is relative and the proxy decides. `node check-env.js`
prints both variables and what each one resolves to.

## Start it

```sh
cp .env.example .env
npm ci
npm start
```

Then <http://localhost:3010>.

The API has to be up first. See `LOCAL-DEV.md` in
[`Ibercivis/OpenRed`](https://github.com/Ibercivis/OpenRed), branch `federation`:

```sh
cd ../OpenRed
docker compose up -d --build
docker compose exec api python manage.py seed_local
```

Sign in with `ada@openred.invalid` / `devpass12345`.

**If you register an account instead**, sign-in will refuse it with *"El correo electrónico no ha
sido verificado"* — `ACCOUNT_EMAIL_VERIFICATION` is `'mandatory'`, as in production, and nothing on
screen tells you where to confirm. The mail is waiting at **<http://localhost:8026/>** (mailpit, in
the API's composition); click the link in it. The seeded accounts need none of this: they are created
already confirmed.

### `npm ci`, not `npm install`

**`npm install` produces a tree that does not compile.** `package.json` uses caret ranges, and three
transitive dependencies have moved on since the lockfile was written:

- `esp-web-tools@10.4.0` wants `@material/web@^2.2.0` and imports
  `@material/web/*/internal/*-styles.js`; `@material/web@2.5.0` ships those as `.css`. Eleven
  "Module not found" errors.
- `date-fns@4` no longer exports `Locale` from `date-fns/locale`, which `src/utils/i18nFormat.ts`
  imports. `TS2305`.

`package-lock.json` is committed and pins the combination that works (`esp-web-tools@10.2.1`,
`@material/web@2.4.1`), and `npm ci` installs exactly that and compiles cleanly. So use `npm ci`,
and **do not commit a regenerated lockfile** as part of local-development work.

One caveat: `npm ci` deletes `node_modules`, and it fails with `ENOTEMPTY` on
`node_modules/.cache/babel-loader` if the dev server is running. Stop the dev server first.

### Ports

| | |
|---|---|
| 3010 | this app — set in `.env`, because **3000 and 3001 are taken** by the other Ibercivis frontends on a development laptop |
| 8020 | the local OpenRed API |

### Tests

`CI=true npm test -- --watchAll=false` runs them. `.github/workflows/tests.yml` runs them on every
pull request into `federation`, with Node 24 and after `npm ci`. They do not need the API. A request
that a test does not fake goes to the address in `.env.test`, and that file says why.

The `jest` block in `package.json` is what lets them load at all: the Jest inside `react-scripts` 5
reads a package's `main` and ignores its `exports`, and three dependencies need something else.

- `axios` 1.x points `main` at an ES module; the mapping sends Jest to its CommonJS build.
- `react-router-dom` 7.7.0 names a `main`, `dist/main.js`, that is not in the package; the mapping
  names the file that is, and does the same for `react-router/dom`.
- `oauth4webapi` ships only ES modules, so it is transformed like the app's own code.

`src/setupTests.ts` also gives jsdom the `TextEncoder` that `react-router` 7 reads. A mapping can go
once the package it names gives Jest a `main` it can load.

There is no test that renders the whole app: the map needs WebGL, which jsdom does not have.

## CORS, which turned out not to be a problem

`CORS_SOLUTION.md` in this repository is about an older state of things and its "install
django-cors-headers" section is no longer needed. `django-cors-headers` **is** installed in OpenRed,
is in `INSTALLED_APPS`, and `CorsMiddleware` is ahead of `CommonMiddleware`; `openred/settings.py`
sets `CORS_ALLOW_ALL_ORIGINS = True` whenever `DEBUG` is on. So the API does send the headers and a
direct cross-origin call works.

The proxy is kept anyway, for two reasons that have nothing to do with CORS: `src/services/api.ts`
uses an empty `baseURL` in development and therefore issues relative URLs, and the proxy keeps
cookies same-origin.

### CSRF, which was a problem

Signing in used to fail with `CSRF Failed: CSRF token missing.` for anyone who had logged into the
API's `/admin/` first. This app authenticates with a token and never sends an `X-CSRFToken` header,
but DRF's `SessionAuthentication` would pick up the admin's session cookie — **cookies ignore the
port**, so `localhost:8020` reaches `localhost:3010` — authenticate the request from it, and then
demand CSRF.

Fixed on the API side: `compose.yaml` there sets `ENABLE_SESSION_AUTH=False`, so the session cookie
is ignored and token auth is the only path. Nothing is needed here, and no cookie-clearing ritual.
If you ever see that error again, you are pointing at an API that does not have that setting.

## Signing in with an Ibercivis account

The Ibercivis citizen science sites share one sign-in service, reached over OpenID Connect; why,
and the service itself, live in
[`Ibercivis/citsci-federation`](https://github.com/Ibercivis/citsci-federation). The button is on
`/login`. "When `/login` shows the button" below says when. This app never shows it unless both of
these are set:

| Variable | |
|---|---|
| `REACT_APP_IBERCIVIS_ACCOUNT_ISSUER` | The service's address. The browser reads its `/.well-known/openid-configuration` from it. |
| `REACT_APP_IBERCIVIS_ACCOUNT_CLIENT_ID` | This app's client at the service. |

**No secret, and there could not be one.** This app starts the flow and receives an authorization
code at `/auth/ibercivis/callback`; the API redeems that code against the secret it holds. Nothing
this bundle carries can mint a session, which is why the client id is safe to ship in it and the
secret is not here. `src/services/ibercivisAccount.ts` is the browser's half: PKCE S256, a `state`
this browser keeps, and the checks on the way back. The protocol work is
[`oauth4webapi`](https://github.com/panva/oauth4webapi)'s, the one dependency this adds.

`npm run build` prints one warning because of it — *Failed to parse source map from
`node_modules/oauth4webapi/src/index.ts`*. That package publishes a source map pointing at
TypeScript it does not ship, and `react-scripts` reads source maps from `node_modules`. The build
succeeds and the bundle is fine; there is nothing to fix here.

**Creating accounts here is over.** `/login` no longer offers a sign-up form, `/register` leads to
`/login`, and the navbar, the landing page and the confirmation screens no longer invite one. So
while `/login` hides the Ibercivis button, this app gives a newcomer no way to get an account. A
newcomer who signs in with an Ibercivis account **gets a separate OpenRed account** with none
of the measurements of any account they already have — the paragraph under the button says so
before anybody presses it. When `IBERCIVIS_ACCOUNT_ONLY` is on in the API, the callback page first
shows OpenRed's terms and asks whether to create that account. Where an OpenRed account already holds the address the service sends,
the API either refuses the arrival, and the page says to use that account's password instead, or
offers to link that account. The setting `IBERCIVIS_ACCOUNT_ONLY` in the API decides which. When
it is off, the API refuses. When it is on, the API offers the link. The API's `LOCAL-DEV.md` says
more.

`src/pages/IbercivisAccountStep.tsx` asks both questions, and the page signs in only if the person
accepts. Declining goes back to `/login` and posts nothing. Both texts are placeholders.
`IBERCIVIS_ACCOUNT_LINK_WORDING` and `IBERCIVIS_NEW_ACCOUNT_WORDING` in
`src/services/ibercivisAccount.ts` name their versions, and the API refuses any other.

`CI=true npx react-scripts test --watchAll=false src/pages/Ibercivis` runs the tests of both.

### When `/login` shows the button

The page asks the API `GET /dj-rest-auth/sign-in-options/` once per load
(`src/services/signInOptions.ts`). The setting `IBERCIVIS_ACCOUNT_ONLY` in the API decides the
answer, so turning it on or off needs no new build of this app.

| The API's answer | `/login` | `/login?ibercivis` |
|---|---|---|
| None yet | Neither the button nor the password form | The same |
| `IBERCIVIS_ACCOUNT_ONLY` is off, or the API cannot be asked | Email and password, and Google | The same, and the Ibercivis button |
| `IBERCIVIS_ACCOUNT_ONLY` is on | Only the Ibercivis button | The same |

**`/login?ibercivis` is for the people who test the Ibercivis sign-in while the setting is off**, in
production too. No page links to it, and it protects nothing: the sign-in service decides who can
sign in. The Ibercivis sign-in checks open the same address.

### What else changes with the setting on

**Passwords are over.** `/reset-password` and `/reset-password/confirm` say so
instead of showing a form, so a reset mail sent before the switch leads nowhere. `/verify-email`
says the same instead of confirming the address, for a confirmation mail sent before the switch.
The paragraph under the button says an existing account is linked rather than signed into with its
password. `/profile` shows the address as text instead of a form, with a link to the page of the
Ibercivis account, which the same answer names in `ibercivis_account_url`. The address changes
there, and the API copies it at the next sign-in.

### What is left of registration

The API's `POST /dj-rest-auth/registration/` is still open, for the Flutter client that calls it.
This app no longer has a `register()` anywhere, which is the point: the closure is the web's, and
`LOCAL-DEV.md` in [`Ibercivis/OpenRed`](https://github.com/Ibercivis/OpenRed) carries the rest of
the reasoning.

One consequence worth knowing. An account here that was **registered but never confirmed** holds
its address, so the Ibercivis route is refused for it and the web no longer offers a second
registration. Whoever is in that state needs the confirmation mail they already have, or an
administrator.

## What works, and what cannot

Verified against the seeded dataset: the statistics screens, the histogram, the H3 heatmap, tracks
and their spectra, devices, device models, stations (including the offline one), the PDF reports, and
sign-in with an email and a password. The API's half of signing in with an Ibercivis account is
covered by OpenRed's own tests, under `users/`. This app's half, and the absence of any sign-up, are
checked by the Ibercivis sign-in checks in
[`Ibercivis/OpenRed`](https://github.com/Ibercivis/OpenRed). That repository's workflow checks out
this branch, `federation`, beside the API, so a pull request here does not run them. Its
`LOCAL-DEV.md` says how to sign in with an Ibercivis account on this machine, and what the checks
find on these pages.

Three things do not, and none of them is caused by the dataset:

**1. Five endpoints this app calls 404 on the API as it stands.** `/api/stats/activity/` and
`/api/stats/records/` exist on no branch (`StatsViewSet` has only `global` and `heatmap`);
`/api/missions/` and `/api/campaigns/` exist only as **nested** routes under a project or a mission;
`/api/profile/` does not exist.

**`…/compact/` is not one of them, and an earlier version of this file said it was.** Both of the
map's data paths are served by OpenRed's `federation` branch — `…/h3-aggregation/` below zoom 15 and
`…/compact/` at zoom 15 and above, for radiation and for light pollution alike — and both were
measured answering `200` with seeded rows on 12 November 2026, against the running API. The wrong
claim came from reading OpenRed's `main`, which until 12 November 2026 was a branch nobody was
running: it had stood still since July 2025 while the application was developed on
`feature/weather-cache-and-stats`. `main` now points at that deployed commit, `federation` is cut
from it, and the endpoint is absent from nowhere. So the API serves the map its data; what the map
still lacks is a basemap, for the Mapbox reason in item 3. One caveat: the measurement was taken on
the API, and this app has not been re-run since OpenRed's `federation` moved to that commit.

**2. `/login` dies without a Google client id, and takes email/password with it.**
`src/index.tsx` mounts `GoogleOAuthProvider` unconditionally with
`process.env.REACT_APP_GOOGLE_CLIENT_ID || ''`, and `LoginPage` calls `useGoogleLogin` as a
top-level hook. With no client id, Google's `gsi/client` throws *"Missing required parameter
client_id"* as the page mounts, and CRA's error overlay covers the screen — so the sign-in form is
unusable even though that path needs no Google at all. A hook cannot be called conditionally, so
there is no fix here that does not restructure the page; instead `.env.example` carries a
**correctly-shaped placeholder** client id, which is enough for the script to initialise. Signing in
with Google will not work locally in any case: that needs a real OAuth client with
`http://localhost:3010` registered as an authorised origin.

If you see that error, your `.env` predates this: copy `.env.example` again and **restart the dev
server** — CRA reads `.env` only at startup — then hard-reload the page.

**3. The map has no basemap, because we have no Mapbox token.** Everything else works without one.
`check-env.js` reports whether a token is present and whether it looks valid (it must start with
`pk.`). Put one in `REACT_APP_MAPBOX_TOKEN` in `.env` if you have a free Mapbox account; nothing
else needs it.

### The mock-data fallback will mislead you

`src/services/api.ts` catches a failed call to measurements, missions or campaigns and silently
returns invented Zaragoza data, with only a `console.warn`:

```ts
console.warn('Failed to fetch measurements from backend, using mock data:', error);
return mockMeasurements;
```

**So a screen full of plausible measurements is not evidence that the API is reachable or that
seeding worked.** Missions and campaigns in particular are *always* mock data right now, because the
flat endpoints do not exist. To check what is real:

```sh
curl http://localhost:3010/api/radiation-measurements/count/
# {"total":384,"movement":240,"static":144}
```

A seeded row carries `raw_data.source == "Safecast"`; a mock row has `id: 1` and the note
"Medición de prueba en Zaragoza centro".

## No production data, anywhere

The sample in the API is built from public sources — Safecast (CC0) and Globe at Night (CC BY 4.0) —
with every field that could name a contributor or an instrument dropped before it reaches the
repository. The accounts, devices and projects are invented. Nothing is copied from production and
there is nothing to anonymise. The reasoning is in `LOCAL-DEV.md` in the OpenRed repository.
