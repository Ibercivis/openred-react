import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
import IbercivisAccountCallbackPage from './IbercivisAccountCallbackPage';

beforeAll(() => i18n.changeLanguage('en'));

test('says the sign-in did not work when none was started in this tab', async () => {
  sessionStorage.clear();

  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/auth/ibercivis/callback?code=abc&state=xyz']}>
        <IbercivisAccountCallbackPage />
      </MemoryRouter>
    </AuthProvider>,
  );

  expect(await screen.findByText(/did not work/i)).toBeInTheDocument();
});
