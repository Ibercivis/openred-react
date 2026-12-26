import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Typography } from '@mui/material';
import { useAuth } from '../context/AuthContext';
import {
  finishIbercivisAccountSignIn,
  IbercivisAccountLinkOffer,
  NoPendingSignIn,
} from '../services/ibercivisAccount';
import { IbercivisAccountLinkStep } from './IbercivisAccountLinkStep';
import { AuthShell } from '../components/ui/AuthShell';
import { Banner } from '../components/ui/Banner';
import { MONO } from '../theme/theme';
import { darkTokens as T } from '../theme/tokens';

/**
 * Where the Ibercivis sign-in service sends the person back to.
 *
 * It reads the code out of the address, hands it to the API, and lands on the
 * map signed in. Three things can go wrong instead: the person declined at the
 * service, the answer is not the one this browser asked for, or the API refuses
 * the arrival -- `AuthContext.loginWithIbercivis` says which refusal is which.
 *
 * When an OpenRed account already holds the address, the API may offer to link
 * it instead, and the page asks before signing anybody in.
 */
const IbercivisAccountCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation(['auth']);
  const { loginWithIbercivis, acceptIbercivisLink, error } = useAuth();
  const [failure, setFailure] = useState<'noPendingSignIn' | 'failed' | null>(null);
  const [offer, setOffer] = useState<IbercivisAccountLinkOffer | null>(null);
  const [linking, setLinking] = useState(false);
  // The code and its verifier are good once, and StrictMode runs effects twice.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const code = await finishIbercivisAccountSignIn(new URL(window.location.href));
        const linkOffer = await loginWithIbercivis(code);
        if (linkOffer) setOffer(linkOffer);
        else navigate('/', { replace: true });
      } catch (reason) {
        setFailure(reason instanceof NoPendingSignIn ? 'noPendingSignIn' : 'failed');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const accept = async () => {
    if (!offer) return;
    setLinking(true);
    try {
      await acceptIbercivisLink(offer);
      navigate('/', { replace: true });
    } catch {
      setOffer(null);
      setFailure('failed');
    } finally {
      setLinking(false);
    }
  };

  return (
    <AuthShell
      kicker={t('auth:ibercivis.kicker')}
      title={t('auth:ibercivis.title')}
      footer={<Link to="/login">{t('auth:ibercivis.backToSignIn')}</Link>}
    >
      {offer ? (
        <IbercivisAccountLinkStep
          email={offer.email}
          busy={linking}
          onAccept={accept}
          onDecline={() => navigate('/login', { replace: true })}
        />
      ) : failure === 'noPendingSignIn' ? (
        // Not an error: the person usually finished in another tab.
        <Banner variant="info" title={t('auth:ibercivis.noPendingSignInTitle')}>
          {t('auth:ibercivis.noPendingSignIn')}
        </Banner>
      ) : failure === 'failed' ? (
        <Banner variant="danger" title={t('auth:ibercivis.errorTitle')}>
          {error || t('auth:ibercivis.failed')}
        </Banner>
      ) : (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontFamily: MONO, fontSize: 12, color: T.textMid }}>
            {t('auth:ibercivis.signingIn')}
          </Typography>
        </Box>
      )}
    </AuthShell>
  );
};

export default IbercivisAccountCallbackPage;
