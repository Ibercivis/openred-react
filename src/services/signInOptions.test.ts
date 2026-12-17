import apiService from './api';

jest.mock('./api', () => ({ __esModule: true, default: { getSignInOptions: jest.fn() } }));

const getSignInOptions = apiService.getSignInOptions as jest.Mock;

// The answer is kept for the page load, so each test loads the module afresh.
function freshModule(): typeof import('./signInOptions') {
  let loaded: typeof import('./signInOptions');
  jest.isolateModules(() => {
    loaded = require('./signInOptions');
  });
  return loaded!;
}

beforeEach(() => getSignInOptions.mockReset());

test('says so when the API takes only an Ibercivis account', async () => {
  getSignInOptions.mockResolvedValue({ ibercivis_account_only: true });

  await expect(freshModule().ibercivisAccountOnly()).resolves.toBe(true);
});

test('says not when the API takes its own sign-ins too', async () => {
  getSignInOptions.mockResolvedValue({ ibercivis_account_only: false });

  await expect(freshModule().ibercivisAccountOnly()).resolves.toBe(false);
});

test('asks the API once per page load', async () => {
  getSignInOptions.mockResolvedValue({ ibercivis_account_only: true });
  const { ibercivisAccountOnly } = freshModule();

  await ibercivisAccountOnly();
  await ibercivisAccountOnly();

  expect(getSignInOptions).toHaveBeenCalledTimes(1);
});

test('an API that cannot be asked is taken to have its own sign-ins open, and is asked again', async () => {
  getSignInOptions.mockRejectedValueOnce(new Error('Network Error'));
  getSignInOptions.mockResolvedValueOnce({ ibercivis_account_only: true });
  const { ibercivisAccountOnly } = freshModule();

  await expect(ibercivisAccountOnly()).resolves.toBe(false);
  await expect(ibercivisAccountOnly()).resolves.toBe(true);
});

const ACCOUNT_PAGE = 'https://accounts.ibercivis.test/realms/citsci/account';

test('names the page of the Ibercivis account, where the address changes', async () => {
  getSignInOptions.mockResolvedValue({ ibercivis_account_only: true, ibercivis_account_url: ACCOUNT_PAGE });

  await expect(freshModule().ibercivisAccountUrl()).resolves.toBe(ACCOUNT_PAGE);
});

test('names no page when the API names none', async () => {
  getSignInOptions.mockResolvedValue({ ibercivis_account_only: false, ibercivis_account_url: null });

  await expect(freshModule().ibercivisAccountUrl()).resolves.toBeNull();
});

test('names no page when the API is older than that answer', async () => {
  getSignInOptions.mockResolvedValue({ ibercivis_account_only: false });

  await expect(freshModule().ibercivisAccountUrl()).resolves.toBeNull();
});

test('asks the API once for both answers', async () => {
  getSignInOptions.mockResolvedValue({ ibercivis_account_only: true, ibercivis_account_url: ACCOUNT_PAGE });
  const { ibercivisAccountOnly, ibercivisAccountUrl } = freshModule();

  await ibercivisAccountOnly();
  await ibercivisAccountUrl();

  expect(getSignInOptions).toHaveBeenCalledTimes(1);
});

test('an API that cannot be asked names no page', async () => {
  getSignInOptions.mockRejectedValueOnce(new Error('Network Error'));

  await expect(freshModule().ibercivisAccountUrl()).resolves.toBeNull();
});
