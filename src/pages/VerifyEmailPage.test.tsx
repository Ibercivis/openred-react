import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import apiService from '../services/api';
import { useIbercivisAccountOnly } from '../services/signInOptions';
import VerifyEmailPage from './VerifyEmailPage';

jest.mock('../services/signInOptions', () => ({
  ...jest.requireActual('../services/signInOptions'),
  useIbercivisAccountOnly: jest.fn(),
}));

const only = useIbercivisAccountOnly as jest.Mock;
const verifyEmail = jest.spyOn(apiService, 'verifyEmail');

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => verifyEmail.mockReset().mockResolvedValue());

function show() {
  render(
    <MemoryRouter initialEntries={['/verify-email?key=abc']}>
      <VerifyEmailPage />
    </MemoryRouter>,
  );
}

test('says passwords are over and confirms nothing when only an Ibercivis account is taken', () => {
  only.mockReturnValue(true);

  show();

  expect(screen.getByText(/no longer uses passwords/i)).toBeInTheDocument();
  expect(verifyEmail).not.toHaveBeenCalled();
});

test('confirms nothing before the API has said whether it may', () => {
  only.mockReturnValue(undefined);

  show();

  expect(verifyEmail).not.toHaveBeenCalled();
});

test('confirms the address otherwise', async () => {
  only.mockReturnValue(false);

  show();

  expect(await screen.findByText(/account verified/i)).toBeInTheDocument();
  expect(verifyEmail).toHaveBeenCalledWith('abc');
});
