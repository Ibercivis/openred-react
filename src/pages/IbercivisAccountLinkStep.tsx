import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Box, Link, Typography } from '@mui/material';
import { PrimaryButton, GhostButton } from '../components/ui/Form';
import { darkTokens as T } from '../theme/tokens';

interface Props {
  email: string;
  busy?: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

/**
 * Asks somebody arriving with an Ibercivis account whether to link it to the
 * OpenRed account that already holds their address. Nothing is linked unless
 * they accept; declining leaves that account as it was.
 *
 * Changing the text means changing `IBERCIVIS_ACCOUNT_LINK_WORDING` in
 * `services/ibercivisAccount.ts` too.
 */
export const IbercivisAccountLinkStep: React.FC<Props> = ({ email, busy, onAccept, onDecline }) => {
  const { t } = useTranslation(['auth']);
  const link = (href: string) => (
    <Link href={href} target="_blank" rel="noopener noreferrer" sx={{ color: T.text }} />
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, overflowWrap: 'anywhere' }}>
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, color: T.text }}>
        {t('auth:ibercivis.linkTitle')}
      </Typography>
      <Typography sx={{ fontSize: 13, color: T.textMid }}>
        {t('auth:ibercivis.linkBody', { email })}
      </Typography>
      <Typography sx={{ fontSize: 13, color: T.textMid }}>
        <Trans
          i18nKey="auth:ibercivis.linkTerms"
          components={{ terms: link('/terms-of-service'), privacy: link('/privacy-policy') }}
        />
      </Typography>
      <Typography sx={{ fontSize: 12, color: T.textDim }}>
        {t('auth:ibercivis.linkDeclineNote')}
      </Typography>
      <PrimaryButton type="button" loading={busy} onClick={onAccept}>
        {t('auth:ibercivis.linkAccept')}
      </PrimaryButton>
      <GhostButton disabled={busy} onClick={onDecline}>
        {t('auth:ibercivis.linkDecline')}
      </GhostButton>
    </Box>
  );
};
