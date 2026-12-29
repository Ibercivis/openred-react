import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { useIbercivisAccountOnly } from '../services/signInOptions';
import LandingPage from './LandingPage';

jest.mock('../services/signInOptions', () => ({
  ...jest.requireActual('../services/signInOptions'),
  useIbercivisAccountOnly: jest.fn(),
}));

const only = useIbercivisAccountOnly as jest.Mock;

beforeAll(() => i18n.changeLanguage('en'));

function show() {
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

test("with the API's own sign-ins open, offers to create an account", () => {
  only.mockReturnValue(false);

  show();

  expect(screen.getByRole('link', { name: /create account/i })).toHaveAttribute('href', '/register');
});

test.each([true, undefined])('offers only to sign in when the API says %s', (answer) => {
  only.mockReturnValue(answer);

  show();

  expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
  expect(screen.queryByRole('link', { name: /create account/i })).not.toBeInTheDocument();
});
