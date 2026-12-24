import React from 'react';
import { render, screen } from '@testing-library/react';
import { AuthInput, FieldLabel, FieldRow } from './Form';

test('each label names the input in its own row', () => {
  render(
    <>
      <FieldRow>
        <FieldLabel required>Email address</FieldLabel>
        <AuthInput type="email" />
      </FieldRow>
      <FieldRow>
        <FieldLabel required>Password</FieldLabel>
        <AuthInput type="password" />
      </FieldRow>
    </>,
  );

  expect(screen.getByLabelText(/email address/i)).toHaveAttribute('type', 'email');
  expect(screen.getByLabelText(/password/i)).toHaveAttribute('type', 'password');
});
