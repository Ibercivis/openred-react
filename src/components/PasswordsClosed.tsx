import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthShell } from './ui/AuthShell';
import { Banner } from './ui/Banner';

/** Shown in place of a password page while passwords are closed. */
export const PasswordsClosed: React.FC = () => {
  const { t } = useTranslation(['auth', 'legal']);
  return (
    <AuthShell
      kicker={t('auth:passwordsClosed.kicker')}
      title={t('auth:passwordsClosed.title')}
      footer={<Link to="/login">{t('auth:common.backToLogin')}</Link>}
    >
      <Banner variant="info" title={t('auth:passwordsClosed.bannerTitle')}>
        {t('auth:passwordsClosed.body', { contact: t('legal:common.contactEmail') })}
      </Banner>
    </AuthShell>
  );
};
