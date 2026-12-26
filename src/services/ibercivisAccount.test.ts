import { createHash, webcrypto } from 'crypto';

const ISSUER = 'https://ibercivis-account.invalid/realms/citsci';

let leftFor: URL;

type Module = typeof import('./ibercivisAccount');

/** Loads the module as a newly opened tab does: with an empty `sessionStorage`. */
function openTab(): Module {
  sessionStorage.clear();
  let tab: Module;
  jest.isolateModules(() => {
    tab = require('./ibercivisAccount');
  });
  return tab!;
}

/** Starts a sign-in in a tab of its own, and returns the `state` sent to the service. */
async function startInATab(): Promise<string> {
  await openTab().startIbercivisAccountSignIn();
  return leftFor.searchParams.get('state')!;
}

function callback(state: string): URL {
  const url = new URL('http://localhost:3000/auth/ibercivis/callback');
  url.search = new URLSearchParams({ code: 'a-code', state }).toString();
  return url;
}

const realLocation = window.location;

beforeEach(async () => {
  localStorage.clear();
  process.env.REACT_APP_IBERCIVIS_ACCOUNT_ISSUER = ISSUER;
  process.env.REACT_APP_IBERCIVIS_ACCOUNT_CLIENT_ID = 'openred-web';
  Object.defineProperty(global, 'crypto', { configurable: true, value: webcrypto });
  // jsdom has its own `ArrayBuffer`, and `oauth4webapi` does not recognise Node's digest as one.
  global.ArrayBuffer = (await webcrypto.subtle.digest('SHA-256', new Uint8Array())).constructor as ArrayBufferConstructor;
  delete (window as any).location;
  (window as any).location = {
    origin: 'http://localhost:3000',
    assign: (url: string) => { leftFor = new URL(url); },
  };
  const discovery = { issuer: ISSUER, authorization_endpoint: `${ISSUER}/protocol/openid-connect/auth` };
  global.fetch = async () => new Response(JSON.stringify(discovery), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
});

afterAll(() => {
  (window as any).location = realLocation;
});

afterEach(() => {
  jest.restoreAllMocks();
});

function minutesPass(minutes: number) {
  const later = Date.now() + minutes * 60_000;
  jest.spyOn(Date, 'now').mockReturnValue(later);
}

test('a sign-in started in one tab finishes in another', async () => {
  const state = await startInATab();

  const { code, code_verifier } = await openTab().finishIbercivisAccountSignIn(callback(state));

  expect(code).toBe('a-code');
  expect(createHash('sha256').update(code_verifier).digest('base64url'))
    .toBe(leftFor.searchParams.get('code_challenge'));
});

/** The service sends the first tab back with this when another tab finishes the sign-in. */
function finishedInAnotherTab(state: string): URL {
  const url = callback(state);
  url.search = new URLSearchParams({
    error: 'temporarily_unavailable', error_description: 'authentication_expired', state,
  }).toString();
  return url;
}

test('the tab that waited for the confirmation does not stop the tab that finishes', async () => {
  const state = await startInATab();
  const waiting = openTab();

  await expect(waiting.finishIbercivisAccountSignIn(finishedInAnotherTab(state)))
    .rejects.toBeInstanceOf(waiting.NoPendingSignIn);

  await expect(openTab().finishIbercivisAccountSignIn(callback(state)))
    .resolves.toHaveProperty('code', 'a-code');
});

test('two sign-ins started in two tabs both finish', async () => {
  const first = await startInATab();
  const second = await startInATab();
  const tab = openTab();

  await expect(tab.finishIbercivisAccountSignIn(callback(first))).resolves.toHaveProperty('code', 'a-code');
  await expect(tab.finishIbercivisAccountSignIn(callback(second))).resolves.toHaveProperty('code', 'a-code');
});

test('a sign-in finishes only once', async () => {
  const state = await startInATab();
  const tab = openTab();
  await tab.finishIbercivisAccountSignIn(callback(state));

  await expect(tab.finishIbercivisAccountSignIn(callback(state))).rejects.toThrow();
});

test('an answer from another service is refused', async () => {
  const state = await startInATab();
  const tab = openTab();
  const answer = callback(state);
  answer.searchParams.set('iss', 'http://another-service.invalid/realms/citsci');

  const refusal = await tab.finishIbercivisAccountSignIn(answer).catch((error: unknown) => error);

  expect(refusal).toBeInstanceOf(Error);
  expect(refusal).not.toBeInstanceOf(tab.NoPendingSignIn);
});

test('a sign-in finishes after the person leaves the password page open for hours', async () => {
  const state = await startInATab();
  minutesPass(8 * 60);

  await expect(openTab().finishIbercivisAccountSignIn(callback(state))).resolves.toHaveProperty('code', 'a-code');
});

test('a sign-in started more than a day ago does not finish', async () => {
  const state = await startInATab();
  minutesPass(25 * 60);
  const tab = openTab();

  await expect(tab.finishIbercivisAccountSignIn(callback(state))).rejects.toBeInstanceOf(tab.NoPendingSignIn);
});

test('starting a sign-in deletes the ones nobody finished in a day', async () => {
  localStorage.setItem('access_token', 'kept');
  const abandoned = await startInATab();
  minutesPass(25 * 60);

  const state = await startInATab();

  const keys = Object.keys(localStorage).join();
  expect(keys).not.toContain(abandoned);
  expect(keys).toContain(state);
  expect(keys).toContain('access_token');
});

test.each(['{not json', 'null', '{"startedAt":"not a time"}'])(
  'an entry that cannot be read (%s) is deleted, and does not stop a new sign-in',
  async (entry) => {
    localStorage.setItem('ibercivis-account.pending.damaged', entry);

    const state = await startInATab();

    expect(localStorage.getItem('ibercivis-account.pending.damaged')).toBeNull();
    await expect(openTab().finishIbercivisAccountSignIn(callback(state))).resolves.toHaveProperty('code', 'a-code');
  },
);
