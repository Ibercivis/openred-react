import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
import { useIbercivisAccountOnly } from '../services/signInOptions';
import Navbar from './Navbar';

jest.mock('../services/signInOptions', () => ({
  ...jest.requireActual('../services/signInOptions'),
  useIbercivisAccountOnly: jest.fn(),
}));

const only = useIbercivisAccountOnly as jest.Mock;

beforeAll(() => i18n.changeLanguage('en'));

function show() {
  render(
    <AuthProvider>
      <MemoryRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<p>the map</p>} />
          <Route path="/register" element={<p>the sign-up form</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

test("with the API's own sign-ins open, leads a newcomer to the sign-up form", () => {
  only.mockReturnValue(false);
  show();

  userEvent.click(screen.getByRole('button', { name: /sign up/i }));

  expect(screen.getByText('the sign-up form')).toBeInTheDocument();
});

test.each([true, undefined])('offers only to sign in when the API says %s', (answer) => {
  only.mockReturnValue(answer);

  show();

  expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /sign up/i })).not.toBeInTheDocument();
});
