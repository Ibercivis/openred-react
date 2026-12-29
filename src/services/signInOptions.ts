/**
 * What the API says about its sign-in (`GET /dj-rest-auth/sign-in-options/`).
 *
 * Whether it takes only an Ibercivis account (`IBERCIVIS_ACCOUNT_ONLY` there).
 * With it on, the API refuses the password form, the sign-up form, the password
 * reset pages and the Google button, so this app hides them. It also decides
 * when `/login` shows the Ibercivis button: LOCAL-DEV.md has the table. And the
 * page of the Ibercivis account (`ibercivis_account_url`), where the address of the account
 * changes while the setting is on.
 *
 * Asked once per page load. An API that cannot be asked is taken to have its
 * own sign-ins open and to name no page, as before this existed, and is asked
 * again next time: if it has closed them, it refuses each one with a message
 * the page shows.
 */
import { useEffect, useState } from 'react';
import apiService, { SignInOptions } from './api';

const WHEN_UNANSWERED: SignInOptions = { ibercivis_account_only: false, ibercivis_account_url: null };

let asked: Promise<SignInOptions> | null = null;

function signInOptions(): Promise<SignInOptions> {
  if (!asked) {
    asked = apiService.getSignInOptions().catch(() => {
      asked = null;
      return WHEN_UNANSWERED;
    });
  }
  return asked;
}

export function ibercivisAccountOnly(): Promise<boolean> {
  return signInOptions().then((options) => options.ibercivis_account_only === true);
}

/** The page of the Ibercivis account, or `null` where the API names none. */
export function ibercivisAccountUrl(): Promise<string | null> {
  return signInOptions().then((options) => options.ibercivis_account_url ?? null);
}

/** `undefined` until the API has answered. */
function useAnswer<T>(ask: () => Promise<T>): T | undefined {
  const [answer, setAnswer] = useState<T>();
  useEffect(() => {
    let mounted = true;
    ask().then((answered) => {
      if (mounted) setAnswer(answered);
    });
    return () => {
      mounted = false;
    };
  }, [ask]);
  return answer;
}

/** `undefined` until the API has answered. */
export function useIbercivisAccountOnly(): boolean | undefined {
  return useAnswer(ibercivisAccountOnly);
}

/** `undefined` until the API has answered. */
export function useIbercivisAccountUrl(): string | null | undefined {
  return useAnswer(ibercivisAccountUrl);
}
