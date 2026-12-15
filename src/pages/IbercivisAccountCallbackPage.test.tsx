import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
import apiService from '../services/api';
import { finishIbercivisAccountSignIn } from '../services/ibercivisAccount';
import { ibercivisAccountOnly } from '../services/signInOptions';
import IbercivisAccountCallbackPage from './IbercivisAccountCallbackPage';

jest.mock('../services/ibercivisAccount', () => {
  const actual = jest.requireActual('../services/ibercivisAccount');
  return { ...actual, finishIbercivisAccountSignIn: jest.fn(actual.finishIbercivisAccountSignIn) };
});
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

test('says the sign-in did not work when none was started in this tab', async () => {
  sessionStorage.clear();

  showCallback();

  expect(await screen.findByText(/did not work/i)).toBeInTheDocument();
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
