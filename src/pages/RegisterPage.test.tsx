import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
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

function show() {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<p>the sign-in page</p>} />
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

test('with only an Ibercivis account taken, leads to the sign-in page', () => {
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

test('says why the API refused the account', async () => {
  only.mockReturnValue(false);
  registerAccount.mockRejectedValue({ response: { data: { email: ['A user with this email already exists.'] } } });
  show();

  fillIn();

  expect((await screen.findAllByText(/already exists/i))[0]).toBeInTheDocument();
  expect(screen.queryByText('check your email')).not.toBeInTheDocument();
});
