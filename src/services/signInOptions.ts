/**
 * Whether the API takes only an Ibercivis account (`IBERCIVIS_ACCOUNT_ONLY`
 * there, `GET /dj-rest-auth/sign-in-options/`). With it on, the API refuses the
 * password form, the password reset pages and the Google button, so this app
 * hides them.
 *
 * Asked once per page load. An API that cannot be asked is taken to have them
 * open, as before this existed, and is asked again next time: if it has closed
 * them, it refuses each one with a message the page shows.
 */
import { useEffect, useState } from 'react';
import apiService from './api';

let asked: Promise<boolean> | null = null;

export function ibercivisAccountOnly(): Promise<boolean> {
  if (!asked) {
    asked = apiService.getSignInOptions().then(
      (options) => options.ibercivis_account_only === true,
      () => {
        asked = null;
        return false;
      },
    );
  }
  return asked;
}

/** `undefined` until the API has answered. */
export function useIbercivisAccountOnly(): boolean | undefined {
  const [only, setOnly] = useState<boolean>();
  useEffect(() => {
    let mounted = true;
    ibercivisAccountOnly().then((answer) => {
      if (mounted) setOnly(answer);
    });
    return () => {
      mounted = false;
    };
  }, []);
  return only;
}
