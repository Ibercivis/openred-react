import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
import { useIbercivisAccountOnly } from '../services/signInOptions';
import LoginPage from './LoginPage';

jest.mock('../services/signInOptions', () => ({
  ...jest.requireActual('../services/signInOptions'),
  useIbercivisAccountOnly: jest.fn(),
}));
const mockAccount = { enabled: true };
jest.mock('../services/ibercivisAccount', () => ({
  ...jest.requireActual('../services/ibercivisAccount'),
  get ibercivisAccountEnabled() {
    return mockAccount.enabled;
  },
}));

const only = useIbercivisAccountOnly as jest.Mock;

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  mockAccount.enabled = true;
});

function showLoginPage(address = '/login') {
  render(
    <GoogleOAuthProvider clientId="a-google-client">
      <AuthProvider>
        <MemoryRouter initialEntries={[address]}>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    </GoogleOAuthProvider>,
  );
}

test('with only an Ibercivis account taken, offers nothing else', () => {
  only.mockReturnValue(true);

  showLoginPage();

  expect(screen.getByRole('button', { name: /ibercivis account/i })).toBeInTheDocument();
  expect(screen.queryByPlaceholderText('••••••••')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /forgot/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /google/i })).not.toBeInTheDocument();
  expect(screen.getByText(/asked to link the two/i)).toBeInTheDocument();
});

test("with the API's own sign-ins open, offers each of them and no Ibercivis account", () => {
  only.mockReturnValue(false);

  showLoginPage();

  expect(screen.getByPlaceholderText('••••••••')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /forgot/i })).toHaveAttribute('href', '/reset-password');
  expect(screen.getByRole('button', { name: /google/i })).toBeInTheDocument();
  expect(screen.queryByText(/ibercivis/i)).not.toBeInTheDocument();
});

test("with the API's own sign-ins open, /login?ibercivis offers an Ibercivis account beside them", () => {
  only.mockReturnValue(false);

  showLoginPage('/login?ibercivis');

  expect(screen.getByRole('button', { name: /ibercivis account/i })).toBeInTheDocument();
  expect(screen.getByText(/separate OpenRed account/i)).toBeInTheDocument();
  expect(screen.getByPlaceholderText('••••••••')).toBeInTheDocument();
});

test.each(['/login', '/login?ibercivis'])('at %s, offers nothing before the API has said which it takes', (address) => {
  only.mockReturnValue(undefined);

  showLoginPage(address);

  expect(screen.queryByText(/ibercivis/i)).not.toBeInTheDocument();
  expect(screen.queryByPlaceholderText('••••••••')).not.toBeInTheDocument();
});

test('says signing in is unavailable when this build cannot offer an Ibercivis account', () => {
  only.mockReturnValue(true);
  mockAccount.enabled = false;

  showLoginPage();

  expect(screen.getByText(/not available right now/i)).toBeInTheDocument();
});

test("with the API's own sign-ins open, leads a newcomer to the sign-up form", () => {
  only.mockReturnValue(false);

  showLoginPage();

  expect(screen.getByRole('link', { name: /sign up/i })).toHaveAttribute('href', '/register');
});

test.each([true, undefined])('leads nobody to the sign-up form when the API says %s', (answer) => {
  only.mockReturnValue(answer);

  showLoginPage();

  expect(screen.queryByRole('link', { name: /sign up/i })).not.toBeInTheDocument();
});
