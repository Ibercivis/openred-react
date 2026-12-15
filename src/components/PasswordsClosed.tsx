import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthShell } from './ui/AuthShell';
import { Banner } from './ui/Banner';

/** In place of a password page, once the API takes only an Ibercivis account. */
export const PasswordsClosed: React.FC = () => {
  const { t } = useTranslation(['auth']);
  return (
    <AuthShell
      kicker={t('auth:passwordsClosed.kicker')}
      title={t('auth:passwordsClosed.title')}
      footer={<Link to="/login">{t('auth:common.backToLogin')}</Link>}
    >
      <Banner variant="info" title={t('auth:passwordsClosed.bannerTitle')}>
        {t('auth:passwordsClosed.body')}
      </Banner>
    </AuthShell>
  );
};
