import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { useIbercivisAccountOnly } from '../services/signInOptions';
import ResetPasswordPage from './ResetPasswordPage';
import ConfirmResetPasswordPage from './ConfirmResetPasswordPage';

jest.mock('../services/signInOptions', () => ({
  ...jest.requireActual('../services/signInOptions'),
  useIbercivisAccountOnly: jest.fn(),
}));

const only = useIbercivisAccountOnly as jest.Mock;

beforeAll(() => i18n.changeLanguage('en'));

const pages: Array<[string, React.ReactElement, string]> = [
  ['asking for a reset', <ResetPasswordPage />, '/reset-password'],
  ['following a reset link', <ConfirmResetPasswordPage />, '/reset-password/confirm?uid=MQ&token=abc'],
];

describe.each(pages)('the page for %s', (_, page, path) => {
  function show() {
    render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>);
  }

  test('says its own sign-in is closed when only an Ibercivis account is taken', () => {
    only.mockReturnValue(true);

    show();

    expect(screen.getByText(/no longer has a sign-in of its own/i)).toBeInTheDocument();
    expect(screen.getByText(/rather not use an Ibercivis account/i))
      .toHaveTextContent(i18n.t('legal:common.contactEmail'));
    expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute('href', '/login');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(document.querySelector('input')).toBeNull();
  });

  test('shows its form otherwise', () => {
    only.mockReturnValue(false);

    show();

    expect(screen.queryByText(/no longer has a sign-in of its own/i)).not.toBeInTheDocument();
    expect(document.querySelector('input')).not.toBeNull();
  });
});

describe.each(pages)('before the API answers, the page for %s', (_, page, path) => {
  test('shows no form that might be closed', () => {
    only.mockReturnValue(undefined);

    render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>);

    expect(document.querySelector('input')).toBeNull();
  });
});
