import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
import apiService from '../services/api';
import { finishIbercivisAccountSignIn } from '../services/ibercivisAccount';
import { ibercivisAccountOnly } from '../services/signInOptions';
import IbercivisAccountCallbackPage from './IbercivisAccountCallbackPage';

jest.mock('../services/ibercivisAccount', () => ({
  ...jest.requireActual('../services/ibercivisAccount'),
  finishIbercivisAccountSignIn: jest.fn(),
}));
jest.mock('../services/signInOptions', () => ({
  ...jest.requireActual('../services/signInOptions'),
  ibercivisAccountOnly: jest.fn(),
}));

beforeAll(() => i18n.changeLanguage('en'));

function showCallback() {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/auth/ibercivis/callback?code=abc&state=xyz']}>
        <IbercivisAccountCallbackPage />
      </MemoryRouter>
    </AuthProvider>,
  );
}

test('a page that can no longer finish the sign-in says so', async () => {
  localStorage.clear();
  // `react-scripts` resets every mock before each test, so the real function is set here.
  (finishIbercivisAccountSignIn as jest.Mock).mockImplementation(
    jest.requireActual('../services/ibercivisAccount').finishIbercivisAccountSignIn,
  );

  showCallback();

  expect(await screen.findByText(/can no longer finish.*sign in again/i)).toBeInTheDocument();
  expect(screen.queryByText('Could not sign in')).not.toBeInTheDocument();
  // The colour of an information message. An error is red.
  expect(screen.getByText('This page has expired')).toHaveStyle({ color: '#1fc5c8' });
});

test('a sign-in that failed says so', async () => {
  (finishIbercivisAccountSignIn as jest.Mock).mockRejectedValue(new Error('access_denied'));

  showCallback();

  expect(await screen.findByText('Could not sign in')).toBeInTheDocument();
  expect(screen.getByText(/did not work/i)).toBeInTheDocument();
});

describe('an arrival at an address an account here already holds', () => {
  beforeEach(() => {
    (finishIbercivisAccountSignIn as jest.Mock).mockResolvedValueOnce({ code: 'abc', code_verifier: 'v' });
    jest.spyOn(apiService, 'loginWithIbercivis').mockRejectedValueOnce({
      response: { status: 400, data: { email: ['Ya existe una cuenta con este correo.'] } },
    });
  });

  test("is sent to that account's password while passwords are open", async () => {
    (ibercivisAccountOnly as jest.Mock).mockResolvedValue(false);

    showCallback();

    expect(await screen.findByText(/sign in below with that address and its password/i)).toBeInTheDocument();
  });

  test('is sent to the contact address while only an Ibercivis account is taken', async () => {
    (ibercivisAccountOnly as jest.Mock).mockResolvedValue(true);

    showCallback();

    expect(await screen.findByText(/cannot be linked.*frasanz@ibercivis\.es/i)).toBeInTheDocument();
  });
});
