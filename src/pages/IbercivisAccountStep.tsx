import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Box, Link, Typography } from '@mui/material';
import { PrimaryButton, GhostButton } from '../components/ui/Form';
import { darkTokens as T } from '../theme/tokens';

interface Props {
  /** `link` when an OpenRed account already holds the address, `newAccount` when none does. */
  question: 'link' | 'newAccount';
  email: string;
  busy?: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

/**
 * Asks somebody arriving with an Ibercivis account whether to link it to the
 * OpenRed account that already holds their address, or whether to create an
 * account when none does. Nothing is linked or created unless they accept.
 *
 * Changing either text means changing its version in
 * `services/ibercivisAccount.ts` too.
 */
export const IbercivisAccountStep: React.FC<Props> = ({ question, email, busy, onAccept, onDecline }) => {
  const { t } = useTranslation(['auth']);
  const link = (href: string) => (
    <Link href={href} target="_blank" rel="noopener noreferrer" sx={{ color: T.text }} />
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, overflowWrap: 'anywhere' }}>
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, color: T.text }}>
        {t(`auth:ibercivis.${question}Title`)}
      </Typography>
      <Typography sx={{ fontSize: 13, color: T.textMid }}>
        {t(`auth:ibercivis.${question}Body`, { email })}
      </Typography>
      <Typography sx={{ fontSize: 13, color: T.textMid }}>
        <Trans
          i18nKey={`auth:ibercivis.${question}Terms`}
          components={{ terms: link('/terms-of-service'), privacy: link('/privacy-policy') }}
        />
      </Typography>
      <Typography sx={{ fontSize: 12, color: T.textDim }}>
        {t(`auth:ibercivis.${question}DeclineNote`)}
      </Typography>
      <PrimaryButton type="button" loading={busy} onClick={onAccept}>
        {t(`auth:ibercivis.${question}Accept`)}
      </PrimaryButton>
      <GhostButton disabled={busy} onClick={onDecline}>
        {t(`auth:ibercivis.${question}Decline`)}
      </GhostButton>
    </Box>
  );
};
