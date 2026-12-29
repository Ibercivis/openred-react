import React from 'react';
import { Axios } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
import { finishIbercivisAccountSignIn } from '../services/ibercivisAccount';
import IbercivisAccountCallbackPage from './IbercivisAccountCallbackPage';

jest.mock('../services/ibercivisAccount', () => ({
  ...jest.requireActual('../services/ibercivisAccount'),
  finishIbercivisAccountSignIn: jest.fn(),
}));

const SIGN_IN = '/dj-rest-auth/ibercivis/';
const NEW_ACCOUNT = '/dj-rest-auth/ibercivis/new-account/';
const OFFER = { new_account_ticket: 'a-ticket', email: 'newcomer@openred.invalid' };

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => localStorage.clear());

let request: jest.SpyInstance;

/** Arrives with an address no OpenRed account holds. `accepted` is the API's answer to accepting. */
async function arrive(accepted: () => Promise<unknown> = async () => ({ status: 200, data: { key: 'a-token' } })) {
  (finishIbercivisAccountSignIn as jest.Mock).mockResolvedValue({ code: 'abc', code_verifier: 'v' });
  request = jest.spyOn(Axios.prototype, 'request').mockImplementation(async ({ url }: any) => {
    if (url === SIGN_IN) return { status: 202, data: OFFER };
    if (url === NEW_ACCOUNT) return accepted();
    return { status: 200, data: { id: 1, email: OFFER.email } };
  });
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/auth/ibercivis/callback?code=abc&state=xyz']}>
        <Routes>
          <Route path="/auth/ibercivis/callback" element={<IbercivisAccountCallbackPage />} />
          <Route path="/" element={<p>the map</p>} />
          <Route path="/login" element={<p>the sign-in page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
  await screen.findByRole('button', { name: 'Create my account' });
}

const posted = (url: string) => request.mock.calls.map(([config]) => config).filter((config) => config.url === url);

test('shows the terms before an account is made, and names no account to link', async () => {
  await arrive();

  expect(screen.getByRole('link', { name: /terms of service/i })).toHaveAttribute('href', '/terms-of-service');
  expect(screen.getByRole('link', { name: /privacy policy/i })).toHaveAttribute('href', '/privacy-policy');
  expect(screen.queryByText(/link|already uses/i)).not.toBeInTheDocument();
  expect(posted(NEW_ACCOUNT)).toHaveLength(0);
});

test('accepting sends the ticket with the version of the text, and signs in', async () => {
  await arrive();

  fireEvent.click(screen.getByRole('button', { name: 'Create my account' }));

  expect(await screen.findByText('the map')).toBeInTheDocument();
  expect(localStorage.getItem('access_token')).toBe('a-token');
  expect(posted(NEW_ACCOUNT).map(({ data }) => data)).toEqual([
    { new_account_ticket: 'a-ticket', wording: '2026-12-new-account-placeholder' },
  ]);
});

test('declining posts nothing and goes back to the sign-in page', async () => {
  await arrive();
  expect(screen.getByText(/no OpenRed account is created/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'No, thanks' }));

  expect(await screen.findByText('the sign-in page')).toBeInTheDocument();
  expect(posted(NEW_ACCOUNT)).toHaveLength(0);
});

test('an acceptance the API refuses asks to sign in again', async () => {
  await arrive(() => Promise.reject({ response: { status: 400, data: {} } }));

  fireEvent.click(screen.getByRole('button', { name: 'Create my account' }));

  await waitFor(() => expect(screen.getByText(/could not confirm.*account was created.*sign in again/i)).toBeInTheDocument());
  expect(screen.queryByRole('button', { name: 'Create my account' })).not.toBeInTheDocument();
});

test('an address an account here holds is asked about linking, and accepting posts the link ticket', async () => {
  (finishIbercivisAccountSignIn as jest.Mock).mockResolvedValue({ code: 'abc', code_verifier: 'v' });
  request = jest.spyOn(Axios.prototype, 'request').mockImplementation(async ({ url }: any) =>
    url === SIGN_IN
      ? { status: 202, data: { link_ticket: 'a-link-ticket', email: 'veteran@openred.invalid' } }
      : { status: 200, data: { key: 'a-token' } },
  );
  render(
    <AuthProvider>
      <MemoryRouter>
        <IbercivisAccountCallbackPage />
      </MemoryRouter>
    </AuthProvider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Link my account' }));

  await waitFor(() =>
    expect(posted('/dj-rest-auth/ibercivis/link/').map(({ data }) => data)).toEqual([
      { link_ticket: 'a-link-ticket', wording: '2026-12-placeholder' },
    ]),
  );
  expect(posted(NEW_ACCOUNT)).toHaveLength(0);
});
