import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../i18n';
import { IbercivisAccountStep } from './IbercivisAccountStep';

beforeAll(() => i18n.changeLanguage('en'));

function showStep() {
  const accept = jest.fn();
  const decline = jest.fn();
  render(
    <IbercivisAccountStep
      question="link"
      email="veteran@openred.invalid"
      onAccept={accept}
      onDecline={decline}
    />,
  );
  return { accept, decline };
}

test('names the account it would link before anything is linked', () => {
  const { accept } = showStep();

  expect(screen.getByText(/veteran@openred\.invalid/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /terms of service/i })).toHaveAttribute('href', '/terms-of-service');
  expect(screen.getByRole('link', { name: /privacy policy/i })).toHaveAttribute('href', '/privacy-policy');
  expect(accept).not.toHaveBeenCalled();
});

test('links only when the person accepts', () => {
  const { accept, decline } = showStep();

  fireEvent.click(screen.getByRole('button', { name: /link/i }));

  expect(accept).toHaveBeenCalledTimes(1);
  expect(decline).not.toHaveBeenCalled();
});

test('declining leaves without linking', () => {
  const { accept, decline } = showStep();

  fireEvent.click(screen.getByRole('button', { name: /no, thanks/i }));

  expect(decline).toHaveBeenCalledTimes(1);
  expect(accept).not.toHaveBeenCalled();
});
