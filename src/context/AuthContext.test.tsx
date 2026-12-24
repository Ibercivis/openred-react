import React from 'react';
import { render } from '@testing-library/react';
import apiService from '../services/api';
import { AuthProvider, useAuth } from './AuthContext';

const signedIn = jest.spyOn(apiService, 'isAuthenticated');

beforeEach(() => {
  // Never answers: these tests are about the time before the API does.
  jest.spyOn(apiService, 'validateTokens').mockReturnValue(new Promise(() => {}));
});

function firstLoading() {
  const seen: boolean[] = [];
  const Reader = () => {
    seen.push(useAuth().loading);
    return null;
  };
  render(
    <AuthProvider>
      <Reader />
    </AuthProvider>,
  );
  return seen[0];
}

test('is loading from the first render while a stored sign-in is checked', () => {
  signedIn.mockReturnValue(true);

  expect(firstLoading()).toBe(true);
});

test('is not loading when no sign-in is stored', () => {
  signedIn.mockReturnValue(false);

  expect(firstLoading()).toBe(false);
});
