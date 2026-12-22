import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { useIbercivisAccountOnly, useIbercivisAccountUrl } from '../services/signInOptions';
import apiService from '../services/api';
import ProfilePage from './ProfilePage';

jest.mock('../services/signInOptions', () => ({
  ...jest.requireActual('../services/signInOptions'),
  useIbercivisAccountOnly: jest.fn(),
  useIbercivisAccountUrl: jest.fn(),
}));
jest.mock('../services/api', () => ({
  __esModule: true,
  default: { getUserStats: jest.fn() },
}));
// Its date-fns locales are ES modules, which the Jest in react-scripts does not load.
jest.mock('../utils/i18nFormat', () => ({
  useLocale: () => ({ formatNumber: String, formatDate: () => '1 Jan 2026' }),
}));
// One object for every render, as the real context keeps it: the page resets its
// form whenever the user changes.
const mockAuth = {
  user: {
    id: 1,
    username: 'rosa',
    email: 'rosa@openred.invalid',
    date_joined: '2026-01-01T00:00:00Z',
    ibercivis_account_id: 'an-ibercivis-account',
  },
  updateUser: jest.fn(),
  logout: jest.fn(),
};
jest.mock('../context/AuthContext', () => ({ useAuth: () => mockAuth }));

const only = useIbercivisAccountOnly as jest.Mock;
const accountPage = useIbercivisAccountUrl as jest.Mock;
const ACCOUNT_PAGE = 'https://accounts.ibercivis.test/realms/citsci/account';

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  accountPage.mockReturnValue(ACCOUNT_PAGE);
  // The statistics never arrive: they are not what these tests are about.
  (apiService.getUserStats as jest.Mock).mockReturnValue(new Promise(() => {}));
});

function showProfilePage() {
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <ProfilePage />
    </MemoryRouter>,
  );
}

test('with only an Ibercivis account taken, shows the address read-only and where to change it', () => {
  only.mockReturnValue(true);

  showProfilePage();

  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument();
  // The header, and the read-only address under "Email".
  expect(screen.getAllByText('rosa@openred.invalid')).toHaveLength(2);
  const link = screen.getByRole('link', { name: /ibercivis account/i });
  expect(link).toHaveAttribute('href', ACCOUNT_PAGE);
  expect(link).toHaveAttribute('target', '_blank');
  expect(screen.getByText(/next time you sign in/i)).toBeInTheDocument();
});

test('with only an Ibercivis account taken and no page named, shows the address and no link', () => {
  only.mockReturnValue(true);
  accountPage.mockReturnValue(null);

  showProfilePage();

  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getAllByText('rosa@openred.invalid')).toHaveLength(2);
  expect(screen.getByText(/next time you sign in/i)).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test("with the API's own sign-ins open, the address can be edited as before", () => {
  only.mockReturnValue(false);

  showProfilePage();

  expect(screen.getByRole('textbox')).toHaveValue('rosa@openred.invalid');
  // The header only: the value of the field is not text.
  expect(screen.getAllByText('rosa@openred.invalid')).toHaveLength(1);
  expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /ibercivis account/i })).not.toBeInTheDocument();
});

test('names the Ibercivis account by its label, as a screen reader reads it', () => {
  only.mockReturnValue(false);

  showProfilePage();

  expect(screen.getByRole('group', { name: 'Ibercivis account' })).toHaveTextContent(/^an-ibercivis-account$/);
});

test('before the API answers, shows no form that might be closed', () => {
  only.mockReturnValue(undefined);
  accountPage.mockReturnValue(undefined);

  showProfilePage();

  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument();
});
