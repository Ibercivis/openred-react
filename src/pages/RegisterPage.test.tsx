import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import { AuthProvider, useAuth } from '../context/AuthContext';
import apiService from '../services/api';
import { useIbercivisAccountOnly } from '../services/signInOptions';
import RegisterPage from './RegisterPage';

jest.mock('../services/signInOptions', () => ({
  ...jest.requireActual('../services/signInOptions'),
  useIbercivisAccountOnly: jest.fn(),
}));

const only = useIbercivisAccountOnly as jest.Mock;
const registerAccount = jest.spyOn(apiService, 'register');

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => registerAccount.mockReset().mockResolvedValue());

/** Like the route guard in App.tsx, which takes the page away during a sign-in. */
const Guest: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  useAuth().loading ? null : <>{children}</>;

function show(signInPage = <p>the sign-in page</p>, start = '/register') {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[start]}>
        <Routes>
          <Route path="/register" element={<Guest><RegisterPage /></Guest>} />
          <Route path="/login" element={signInPage} />
          <Route path="/email-verification" element={<p>check your email</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

function fillIn() {
  userEvent.type(screen.getByLabelText(/^email address/i), 'newcomer@openred.invalid');
  userEvent.type(screen.getByLabelText(/^password/i), 'a-long-password');
  userEvent.type(screen.getByLabelText(/^confirm password/i), 'a-long-password');
  userEvent.click(screen.getByRole('button', { name: /create account/i }));
}

test("with the API's own sign-ins open, a newcomer creates an account and is told to check their email", async () => {
  only.mockReturnValue(false);
  show();

  fillIn();

  expect(await screen.findByText('check your email')).toBeInTheDocument();
  expect(registerAccount).toHaveBeenCalledWith({
    email: 'newcomer@openred.invalid',
    password1: 'a-long-password',
    password2: 'a-long-password',
  });
});

test('when the API takes only an Ibercivis account, leads to the sign-in page', () => {
  only.mockReturnValue(true);

  show();

  expect(screen.getByText('the sign-in page')).toBeInTheDocument();
});

test('shows no form before the API has said whether it takes one', () => {
  only.mockReturnValue(undefined);

  show();

  expect(screen.queryByRole('button', { name: /create account/i })).not.toBeInTheDocument();
  expect(screen.queryByText('the sign-in page')).not.toBeInTheDocument();
});

test('keeps the form as it was, and says at the field why the API refused the account', async () => {
  only.mockReturnValue(false);
  registerAccount.mockRejectedValue({ response: { data: { email: ['A user with this email already exists.'] } } });
  show();

  fillIn();

  expect(await screen.findByText('A user with this email already exists.')).toBeInTheDocument();
  expect(screen.getByText('Please fix the highlighted fields')).toBeInTheDocument();
  expect(screen.getByLabelText(/^email address/i)).toHaveValue('newcomer@openred.invalid');
});

test('shows a refusal that is about no field', async () => {
  only.mockReturnValue(false);
  registerAccount.mockRejectedValue({ response: { data: { non_field_errors: ['Try again later.'] } } });
  show();

  fillIn();

  expect(await screen.findByText('Try again later.')).toBeInTheDocument();
});

/** Signs in with a password the API refuses, and shows the error AuthContext keeps. */
const SignIn: React.FC = () => {
  const { login, error } = useAuth();
  return (
    <>
      <p>{error ?? 'no error'}</p>
      <button onClick={() => login({ email: 'a@openred.invalid', password: 'wrong' }).catch(() => {})}>sign in</button>
      <Link to="/register">sign up</Link>
    </>
  );
};

test('the error of a failed sign-in is gone when the person goes back to sign in', async () => {
  only.mockReturnValue(false);
  jest.spyOn(apiService, 'login').mockRejectedValue({ response: { data: { detail: 'Wrong password.' } } });
  show(<SignIn />, '/login');
  userEvent.click(screen.getByRole('button', { name: 'sign in' }));
  await screen.findByText('Wrong password.');

  userEvent.click(screen.getByRole('link', { name: 'sign up' }));
  userEvent.click(await screen.findByRole('link', { name: /sign in here/i }));

  expect(screen.getByText('no error')).toBeInTheDocument();
});

test('shows why the API refused when it takes only an Ibercivis account', async () => {
  only.mockReturnValue(false);
  registerAccount.mockRejectedValue({
    response: { status: 403, data: { detail: 'Sign in with your Ibercivis account.', code: 'ibercivis_account_only' } },
  });
  show();

  fillIn();

  expect(await screen.findByText('Sign in with your Ibercivis account.')).toBeInTheDocument();
});
