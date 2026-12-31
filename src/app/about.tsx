import * as Application from 'expo-application';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, Platform } from 'react-native';

import { AppText } from '@/components/app-text';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { showMessage } from '@/components/show-message';
import { PRIVACY_POLICY_URL, SOURCE_CODE_URL, SOURCES } from '@/features/about/links';
import { ListRow } from '@/features/azkar/components/list-row';

/** Privacy in short, the sources and their credits, and the app's version and build. */
export default function AboutScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  // Links open in the browser: the app itself has no internet access.
  const open = (url: string) =>
    Linking.openURL(url).catch((error: unknown) => {
      console.warn('Link could not be opened', error);
      showMessage(`${t('about.linkFailed')}\n${url}`, [
        { text: t('about.copyLink'), onPress: () => void Clipboard.setStringAsync(url) },
        { text: t('about.close'), style: 'cancel' },
      ]);
    });
  const link = { role: 'link', hint: t('about.opensBrowser') } as const;

  return (
    <Screen edges={HEADER_EDGES}>
      <Section title={t('about.privacyTitle')}>
        <AppText>{t('about.privacyData')}</AppText>
        <AppText color="muted">
          {t(Platform.OS === 'ios' ? 'about.privacyNoneIos' : 'about.privacyNone')}
        </AppText>
        <ListRow
          {...link}
          title={t('about.privacyLink')}
          onPress={() => void open(PRIVACY_POLICY_URL)}
        />
      </Section>

      <Section title={t('about.sourcesTitle')} body={t('about.sourcesBody')}>
        {SOURCES.map(({ key, url }) => (
          <ListRow
            {...link}
            key={key}
            title={t(`about.sources.${key}.name`)}
            detail={t(`about.sources.${key}.detail`)}
            onPress={() => void open(url)}
          />
        ))}
      </Section>

      <Section title={t('about.appTitle')}>
        <AppText color="muted">
          {t('about.version', {
            version: Application.nativeApplicationVersion ?? '-',
            // The build number (Play version code, App Store build), which tells two builds of one version apart.
            build: Application.nativeBuildVersion ?? '-',
          })}
        </AppText>
        <ListRow
          {...link}
          title={t('about.code')}
          detail={t('about.codeDetail')}
          onPress={() => void open(SOURCE_CODE_URL)}
        />
        <ListRow
          title={t('about.licenses.title')}
          detail={t('about.licenses.detail')}
          onPress={() => router.push('/licenses')}
        />
      </Section>
    </Screen>
  );
}
