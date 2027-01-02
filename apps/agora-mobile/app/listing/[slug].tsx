import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  fetchMarketplaceListing,
  MARKETPLACE_CATEGORY_LABELS,
  submitMarketplaceLead,
  trackMarketplaceEvent,
  type MarketplaceListingDto,
} from '@saasfly/shared/marketplace';
import { AGORA_API_BASE_URL } from '@/src/config';
import {
  fetchCatalog,
  PRODUCT_NATURE_LABELS,
  PRODUCT_NATURE_LABELS_EN,
  VERIFICATION_LABELS,
  VERIFICATION_LABELS_EN,
  type CatalogItem,
} from '@/src/api/agora';
import { isFavoriteListing, toggleFavoriteListing } from '@/src/storage/favorites';
import { SheetModal } from '@/src/components/SheetModal';
import { useI18n } from '@/src/i18n';
import { useCurrency } from '@/src/currency/useCurrency';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

const UTM_KEYS = ['gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

function param(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

function isComingSoonCta(cta: { label?: string | null; mode?: string | null } | null | undefined): boolean {
  return cta?.mode === 'REQUEST_ACCESS' && /pr[oó]ximamente|coming soon/i.test(String(cta?.label || ''));
}

export default function ListingDetail() {
  useTheme();
  const { t, language, isEnglish } = useI18n();
  const { formatPrice } = useCurrency();
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const slug = param(params.slug);
  const [listing, setListing] = useState<MarketplaceListingDto | null>(null);
  const [catalogItem, setCatalogItem] = useState<CatalogItem | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', consent: false });
  const [leadState, setLeadState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [leadError, setLeadError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'lead' | 'rwa' | null>(null);
  const [w2eConfig, setW2eConfig] = useState<any>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [item, catalog] = await Promise.all([
          fetchMarketplaceListing(slug, { baseUrl: AGORA_API_BASE_URL }),
          fetchCatalog().catch(() => [] as CatalogItem[]),
        ]);
        if (active) {
          setListing(item);
          setCatalogItem(catalog.find((c) => c.slug === item.slug) ?? null);
          void trackMarketplaceEvent(
            {
              listingSlug: item.slug,
              eventType: 'view',
              channel: 'mobile',
              path: `/listing/${item.slug}`,
            },
            { baseUrl: AGORA_API_BASE_URL },
          );
        }
      } catch {
        if (active) setError(t('No fue posible cargar esta ficha.', 'Could not load this listing.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    if (slug) void load();
    if (slug) void isFavoriteListing(slug).then((v) => { if (active) setFavorite(v); });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!listing || listing.category !== 'RWA_REAL_ESTATE') return;
    let active = true;
    setLoadingConfig(true);
    fetch(`${AGORA_API_BASE_URL}/api/projects/${encodeURIComponent(listing.tenantSlug)}`, {
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active) setW2eConfig(data?.w2eConfig || null);
      })
      .catch(() => {
        // La ficha sigue disponible aunque el config público falle.
      })
      .finally(() => {
        if (active) setLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, [listing]);

  async function handleToggleFavorite() {
    if (!slug) return;
    const next = await toggleFavoriteListing(slug);
    setFavorite(next.includes(slug.trim().toLowerCase()));
  }

  async function submitLead() {
    if (!listing || leadState === 'loading') return;
    if (!form.name.trim() || !form.email.trim() || !form.consent) {
      setLeadState('error');
      setLeadError(t('Completa tu nombre, correo y acepta el contacto.', 'Enter your name, email and accept contact.'));
      return;
    }
    setLeadState('loading');
    setLeadError(null);
    const utm: Record<string, string> = {};
    for (const key of UTM_KEYS) {
      const value = param(params[key as keyof typeof params]);
      if (value) utm[key] = value;
    }
    try {
      await submitMarketplaceLead(
        {
          listingSlug: listing.slug,
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          message: form.message.trim() || undefined,
          consent: true,
          landingPage: `/listing/${listing.slug}`,
          ...utm,
        },
        { baseUrl: AGORA_API_BASE_URL },
      );
      setLeadState('success');
      void trackMarketplaceEvent(
        {
          listingSlug: listing.slug,
          eventType: 'lead',
          channel: 'mobile',
          path: `/listing/${listing.slug}`,
          utm_source: utm.utm_source,
          utm_medium: utm.utm_medium,
          utm_campaign: utm.utm_campaign,
          utm_content: utm.utm_content,
        },
        { baseUrl: AGORA_API_BASE_URL },
      );
    } catch {
      setLeadState('error');
      setLeadError(t('No pudimos registrar tu solicitud. Intenta de nuevo o escríbenos.', 'We could not register your request. Try again or contact us.'));
    }
  }

  async function shareListing() {
    if (!listing) return;
    void trackMarketplaceEvent(
      {
        listingSlug: listing.slug,
        eventType: 'click',
        channel: 'mobile',
        target: 'share',
        path: `/listing/${listing.slug}`,
      },
      { baseUrl: AGORA_API_BASE_URL },
    );
    try {
      await Share.share({
        message: `${listing.title} — Agora by Pandora's\nhttps://app.pandoras.finance/marketplace/${listing.slug}`,
      });
    } catch {
      // Usuario canceló o el share no está disponible; no es error de UI.
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.emerald} />
      </View>
    );
  }

  if (error || !listing) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: t('Detalle', 'Listing'), headerBackTitle: t('Atrás', 'Back') }} />
        <Text style={styles.errorText}>{t('Ficha no disponible.', 'Listing not available.')}</Text>
      </View>
    );
  }

  const comingSoon = isComingSoonCta(listing.cta);
  const isRwa = listing.category === 'RWA_REAL_ESTATE';
  const links = listing.links;
  const externalLinks: Array<{ label: string; url: string; target: string }> = [];
  if (links.web) externalLinks.push({ label: listing.cta.label || 'Visitar portal', url: links.web, target: 'web' });
  if (links.iosAppStore) externalLinks.push({ label: 'App Store', url: links.iosAppStore, target: 'iosAppStore' });
  if (links.googlePlay) externalLinks.push({ label: 'Google Play', url: links.googlePlay, target: 'googlePlay' });
  if (links.deepLink) externalLinks.push({ label: 'Abrir en app', url: links.deepLink, target: 'deepLink' });
  const socialLinks: Array<{ label: string; url: string }> = [];
  if (links.discord) socialLinks.push({ label: t('Discord · Discusiones', 'Discord · Discussions'), url: links.discord });
  if (links.x) socialLinks.push({ label: 'X', url: links.x });
  if (links.telegram) socialLinks.push({ label: 'Telegram', url: links.telegram });
  if (links.instagram) socialLinks.push({ label: 'Instagram', url: links.instagram });
  if (links.youtube) socialLinks.push({ label: 'YouTube', url: links.youtube });
  if (links.linkedin) socialLinks.push({ label: 'LinkedIn', url: links.linkedin });

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('Detalle', 'Listing'), headerBackTitle: t('Atrás', 'Back') }} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.coverWrap}>
          {(listing.coverUrl && listing.coverUrl.startsWith('https://')) ||
          (listing.iconUrl && listing.iconUrl.startsWith('https://')) ? (
            <Image
              source={{ uri: (listing.coverUrl || listing.iconUrl || '').toString() }}
              style={styles.cover}
            />
          ) : (
            <View style={styles.coverFallback}>
              <Text style={styles.coverFallbackText}>{listing.title}</Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.category}>
            {MARKETPLACE_CATEGORY_LABELS[listing.category]?.[language] ?? listing.category}
          </Text>
          <Text style={styles.title}>{listing.title}</Text>
          {listing.tagline ? <Text style={styles.tagline}>{listing.tagline}</Text> : null}

          {listing.badges.length > 0 ? (
            <View style={styles.badgesRow}>
              {listing.badges.map((badge) => (
                <View key={badge} style={styles.badge}>
                  <Text style={styles.badgeText}>{badge}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <Text style={styles.description}>{listing.description}</Text>

          <View style={styles.links}>
            {externalLinks.length > 0 ? (
              externalLinks.map((link, index) => (
                <Pressable
                  key={link.url}
                  onPress={() => {
                    void trackMarketplaceEvent(
                      {
                        listingSlug: listing.slug,
                        eventType: 'click',
                        channel: 'mobile',
                        target: link.target,
                        path: `/listing/${listing.slug}`,
                      },
                      { baseUrl: AGORA_API_BASE_URL },
                    );
                    void Linking.openURL(link.url);
                  }}
                  style={index === 0 ? styles.primaryButton : styles.secondaryButton}
                >
                  <Text style={index === 0 ? styles.primaryButtonText : styles.secondaryButtonText}>
                    {link.label}
                  </Text>
                </Pressable>
              ))
            ) : comingSoon ? (
              <View style={styles.comingSoonBox}>
                <Text style={styles.comingSoonTitle}>{t('PRÓXIMAMENTE EN AGORA', 'COMING SOON ON AGORA')}</Text>
                <Text style={styles.comingSoonText}>
                  {t(
                    'Aún no disponible para adquisición o acceso. Estamos preparando su membresía, accesos y credenciales verificables.',
                    'Not available for purchase or access yet. We are preparing its membership, access and verifiable credentials.',
                  )}
                </Text>
              </View>
            ) : (
              <Text style={styles.mutedText}>{t('Esta ficha aún no tiene enlace de acceso verificado.', 'This listing has no verified access link yet.')}</Text>
            )}
            <Pressable style={styles.secondaryButton} onPress={() => void shareListing()}>
              <Text style={styles.secondaryButtonText}>{t('Compartir ficha', 'Share listing')}</Text>
            </Pressable>
            {socialLinks.length > 0 ? (
              <View style={styles.socialBlock}>
                <Text style={styles.offerLabel}>{t('COMUNIDAD Y REDES', 'COMMUNITY & SOCIAL')}</Text>
                <View style={styles.socialRow}>
                  {socialLinks.map((social) => (
                    <Pressable
                      key={social.url}
                      style={styles.socialChip}
                      onPress={() => void Linking.openURL(social.url)}
                    >
                      <Text style={styles.socialChipText}>{social.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          <Text style={styles.meta}>
            tenant /{listing.tenantSlug} · {listing.platforms.join(' · ') || 'web'} · v{listing.version}
          </Text>
          <Pressable
            style={[styles.favoriteButton, favorite && styles.favoriteButtonActive]}
            onPress={() => void handleToggleFavorite()}
          >
            <Text style={[styles.favoriteText, favorite && styles.favoriteTextActive]}>
              {favorite ? t('★ Guardado en favoritos', '★ Saved to favorites') : t('☆ Guardar en favoritos', '☆ Save to favorites')}
            </Text>
          </Pressable>
        </View>

        {isRwa ? (
          <View style={styles.card}>
            <Text style={styles.rwaEyebrow}>{t('ACTIVO REAL · RWA VERIFICADO', 'REAL-WORLD ASSET · VERIFIED RWA')}</Text>
            <Text style={styles.sectionTitle}>{t('ACCESO, TICKETS Y GOBERNANZA', 'ACCESS, TICKETS & GOVERNANCE')}</Text>
            <Text style={styles.mutedText}>
              {t(
                'Acceso/membresía primero, fases de adquisición de artefactos y DAO con tu wallet conectada. Todo desde Agora.',
                'Access/membership first, artifact acquisition phases and DAO with your wallet connected. All from Agora.',
              )}
            </Text>
            <Pressable style={styles.primaryButton} onPress={() => setSheet('rwa')}>
              <Text style={styles.primaryButtonText}>{t('ABRIR PANEL RWA', 'OPEN RWA PANEL')}</Text>
            </Pressable>
            <Text style={styles.mutedText}>
              {t(
                "El acceso, los artefactos y el DAO se ejecutan on-chain en el protocolo de S'Narai; Agora presenta la interfaz y muestra evidencia.",
                "Access, artifacts and DAO execute on-chain on S'Narai protocol; Agora presents the interface and shows evidence.",
              )}
            </Text>
          </View>
        ) : null}

        {catalogItem ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('Oferta y evidencia', 'Offer & evidence')}</Text>
            <View style={styles.offerRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.offerLabel}>{t('Tipo', 'Type')}</Text>
                <Text style={styles.offerValue}>
                  {isEnglish
                    ? PRODUCT_NATURE_LABELS_EN[catalogItem.productNature]
                    : PRODUCT_NATURE_LABELS[catalogItem.productNature]}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.offerLabel}>{t('Precio / acceso', 'Price / access')}</Text>
                <Text style={styles.offerValue}>{formatPrice(catalogItem.pricing)}</Text>
              </View>
            </View>
            {catalogItem.verificationFlags.length > 0 ? (
              <View style={styles.badgesRow}>
                {catalogItem.verificationFlags.map((flag) => (
                  <View key={flag} style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {isEnglish ? VERIFICATION_LABELS_EN[flag] : VERIFICATION_LABELS[flag]}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={styles.offerLinks}>
              {catalogItem.evidence.contractAddress && catalogItem.evidence.chainId === 8453 ? (
                <Pressable
                  onPress={() =>
                    void Linking.openURL(
                      `https://basescan.org/address/${catalogItem.evidence.contractAddress}`,
                    )
                  }
                >
                  <Text style={styles.offerLink}>{t('Contrato en Base ↗', 'Contract on Base ↗')}</Text>
                </Pressable>
              ) : null}
              {catalogItem.evidence.whitepaperUrl ? (
                <Pressable
                  onPress={() => void Linking.openURL(catalogItem.evidence.whitepaperUrl!)}
                >
                  <Text style={styles.offerLink}>Whitepaper ↗</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.mutedText}>
              {t(
                'Cómo participar: revisa la evidencia, solicita información o due diligence y el equipo del tenant te comparte el proceso de acceso. Agora no garantiza rendimientos; revisa los términos del proyecto.',
                'How to participate: review the evidence, request information or due diligence, and the tenant team shares the access process. Agora does not guarantee returns; review the project terms.',
              )}
            </Text>
          </View>
        ) : null}

        {comingSoon ? null : (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('Solicitar información', 'Request information')}</Text>
          <Text style={styles.mutedText}>
            {t(
              `Déjanos tus datos y el equipo de ${listing.title} te contacta por correo. Sin compromiso.`,
              `Leave your details and the ${listing.title} team will contact you by email. No commitment.`,
            )}
          </Text>
          {leadState === 'success' ? (
            <View style={styles.successBox}>
              <Text style={styles.successText}>{t('Solicitud recibida. Te responden por correo.', 'Request received. They will reply by email.')}</Text>
            </View>
          ) : (
            <Pressable style={styles.primaryButton} onPress={() => setSheet('lead')}>
              <Text style={styles.primaryButtonText}>{t('SOLICITAR INFORMACIÓN', 'REQUEST INFORMATION')}</Text>
            </Pressable>
          )}
        </View>
        )}
      </ScrollView>

      <SheetModal
        visible={sheet === 'lead'}
        onClose={() => setSheet(null)}
        eyebrow={listing.title}
        title={t('Solicitar información', 'Request information')}
      >
        {leadState === 'success' ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{t('Solicitud recibida. Te responden por correo.', 'Request received. They will reply by email.')}</Text>
          </View>
        ) : (
          <>
            <Text style={styles.mutedText}>
              {t(
                `Déjanos tus datos y el equipo de ${listing.title} te contacta por correo. Sin compromiso.`,
                `Leave your details and the ${listing.title} team will contact you by email. No commitment.`,
              )}
            </Text>
            <TextInput
              value={form.name}
              onChangeText={(name) => setForm({ ...form, name })}
              placeholder={t('Nombre', 'Name')}
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
              autoComplete="name"
            />
            <TextInput
              value={form.email}
              onChangeText={(email) => setForm({ ...form, email })}
              placeholder={t('Correo', 'Email')}
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <TextInput
              value={form.phone}
              onChangeText={(phone) => setForm({ ...form, phone })}
              placeholder={t('WhatsApp (opcional)', 'WhatsApp (optional)')}
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
              keyboardType="phone-pad"
            />
            <TextInput
              value={form.message}
              onChangeText={(message) => setForm({ ...form, message })}
              placeholder={t('¿Qué te gustaría saber? (opcional)', 'What would you like to know? (optional)')}
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, styles.textarea]}
              multiline
            />
            <Pressable
              style={styles.consentRow}
              onPress={() => setForm({ ...form, consent: !form.consent })}
            >
              <View style={[styles.checkbox, form.consent && styles.checkboxChecked]}>
                {form.consent ? <Text style={styles.checkboxMark}>✓</Text> : null}
              </View>
              <Text style={styles.consentText}>
                {t(
                  `Acepto que ${listing.title} (${listing.tenantSlug}) me contacte por correo sobre esta solicitud. Puedo darme de baja cuando quiera.`,
                  `I agree that ${listing.title} (${listing.tenantSlug}) may contact me by email about this request. I can opt out anytime.`,
                )}
              </Text>
            </Pressable>
            {leadError ? <Text style={styles.errorInline}>{leadError}</Text> : null}
            <Pressable
              style={[styles.primaryButton, leadState === 'loading' && { opacity: 0.6 }]}
              onPress={() => void submitLead()}
              disabled={leadState === 'loading'}
            >
              <Text style={styles.primaryButtonText}>
                {leadState === 'loading' ? t('Enviando...', 'Sending...') : t('ENVIAR SOLICITUD', 'SEND REQUEST')}
              </Text>
            </Pressable>
          </>
        )}
      </SheetModal>

      <SheetModal
        visible={sheet === 'rwa'}
        onClose={() => setSheet(null)}
        eyebrow={`${listing.title} · BASE`}
        title={t('Acceso, tickets y gobernanza', 'Access, tickets & governance')}
      >
        <Text style={styles.rwaEyebrow}>{t('ACTIVO REAL · RWA VERIFICADO', 'REAL-WORLD ASSET · VERIFIED RWA')}</Text>
        <Text style={styles.mutedText}>
          {t(
            'Obtén primero tu acceso/membresía, adquiere artefactos en las fases activas y entra al DAO con tu wallet conectada. El checkout se completa en la web de Agora.',
            'First get your access/membership, acquire artifacts in active phases and enter the DAO with your wallet connected. Checkout completes on Agora web.',
          )}
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => {
            setSheet(null);
            void WebBrowser.openBrowserAsync(
              `${AGORA_API_BASE_URL}/marketplace/${encodeURIComponent(listing.tenantSlug)}?action=access`,
            );
          }}
        >
          <Text style={styles.primaryButtonText}>{t('1 · OBTENER ACCESO / MEMBRESÍA', '1 · GET ACCESS / MEMBERSHIP')}</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>{t('FASES DE ARTEFACTOS', 'ARTIFACT PHASES')}</Text>
        {loadingConfig ? (
          <View style={styles.inlineCenter}>
            <ActivityIndicator color={colors.cyan} />
            <Text style={styles.mutedText}>{t('Cargando fases…', 'Loading phases…')}</Text>
          </View>
        ) : Array.isArray(w2eConfig?.phases) && w2eConfig.phases.length > 0 ? (
          w2eConfig.phases.map((phase: any) => {
            const active = phase?.isActive === true;
            const phaseId = String(phase?.id || phase?.name || 'default');
            const price = Number(phase?.tokenPrice || phase?.price || 0);
            return (
              <View key={phaseId} style={styles.phaseCard}>
                <View style={styles.phaseTop}>
                  <Text style={styles.phaseName}>{phase?.name || phaseId}</Text>
                  <View style={[styles.phasePill, active ? styles.phasePillActive : styles.phasePillIdle]}>
                    <Text style={[styles.phasePillText, active ? styles.phasePillTextActive : styles.phasePillTextIdle]}>
                      {active ? t('ACTIVA', 'ACTIVE') : t('PRÓXIMAMENTE', 'COMING SOON')}
                    </Text>
                  </View>
                </View>
                <Text style={styles.phasePrice}>
                  {price > 0 ? `${price.toLocaleString(undefined, { maximumFractionDigits: 2 })} USDC` : t('Gratis', 'Free')}
                </Text>
                {phase?.description ? <Text style={styles.phaseDesc}>{phase.description}</Text> : null}
                <Pressable
                  disabled={!active}
                  style={[styles.secondaryButton, !active && styles.phaseButtonDisabled]}
                  onPress={() => {
                    setSheet(null);
                    void WebBrowser.openBrowserAsync(
                      `${AGORA_API_BASE_URL}/pay/${encodeURIComponent(listing.tenantSlug)}/${encodeURIComponent(phaseId)}`,
                    );
                  }}
                >
                  <Text style={styles.secondaryButtonText}>
                    {active ? t('ADQUIRIR EN CHECKOUT', 'BUY IN CHECKOUT') : t('PRÓXIMAMENTE', 'COMING SOON')}
                  </Text>
                </Pressable>
              </View>
            );
          })
        ) : (
          <Text style={styles.mutedText}>
            {t('Sin fases publicadas para este tenant.', 'No published phases for this tenant.')}
          </Text>
        )}

        <Pressable
          style={styles.secondaryButton}
          onPress={() => {
            setSheet(null);
            void WebBrowser.openBrowserAsync(
              `${AGORA_API_BASE_URL}/marketplace/daos/${encodeURIComponent(listing.tenantSlug)}`,
            );
          }}
        >
          <Text style={styles.secondaryButtonText}>{t('3 · ENTRAR AL DAO', '3 · ENTER THE DAO')}</Text>
        </Pressable>
        {links.discord ? (
          <Pressable
            style={styles.secondaryButton}
            onPress={() => {
              setSheet(null);
              void Linking.openURL(links.discord!);
            }}
          >
            <Text style={styles.secondaryButtonText}>{t('DISCUSIONES EN DISCORD', 'DISCUSSIONS ON DISCORD')}</Text>
          </Pressable>
        ) : null}
        <Text style={styles.mutedText}>
          {t(
            "El acceso, los artefactos y el DAO se ejecutan on-chain en el protocolo de S'Narai; Agora presenta la interfaz y muestra evidencia.",
            "Access, artifacts and DAO execute on-chain on S'Narai protocol; Agora presents the interface and shows evidence.",
          )}
        </Text>
      </SheetModal>
    </KeyboardAvoidingView>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 48, gap: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 20 },
  coverWrap: {
    height: 210,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.inkBg,
    borderWidth: 1,
    borderColor: colors.inkSoft,
    ...shadow.card,
  },
  cover: { width: '100%', height: '100%' },
  coverFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
  coverFallbackText: {
    color: colors.accent,
    fontSize: 30,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
    letterSpacing: -1,
    paddingHorizontal: 24,
    textAlign: 'center',
  },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 20,
    gap: 11,
    ...shadow.card,
  },
  category: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
    letterSpacing: 1.4,
  },
  title: {
    ...typography.display,
    fontSize: 28,
    lineHeight: 29,
    letterSpacing: -1.1,
  },
  tagline: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  comingSoonBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cyanBorder,
    backgroundColor: colors.cyanSoft,
    padding: 14,
    gap: 4,
  },
  comingSoonTitle: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  comingSoonText: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  rwaEyebrow: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.3,
  },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  badgeText: {
    color: colors.textMuted,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  description: { color: colors.text, fontSize: 13.5, lineHeight: 21 },
  links: { gap: 8, marginTop: 4 },
  primaryButton: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingVertical: 15,
    alignItems: 'center',
  },
  primaryButtonText: { ...typography.pillButton, fontSize: 10 },
  secondaryButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.ink,
    fontSize: 9.5,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  meta: {
    color: colors.textSubtle,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  offerRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  offerLabel: {
    color: colors.textSubtle,
    fontSize: 8.5,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.9,
  },
  offerValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '900',
    fontStyle: 'italic',
    marginTop: 2,
  },
  favoriteButton: {
    marginTop: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingVertical: 11,
    alignItems: 'center',
  },
  favoriteButtonActive: {
    borderColor: colors.cyanBorder,
    backgroundColor: colors.cyanSoft,
  },
  favoriteText: {
    color: colors.textMuted,
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  favoriteTextActive: { color: '#0E7490' },
  socialBlock: { gap: 8, marginTop: 6 },
  socialRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  socialChip: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  socialChipText: {
    color: colors.text,
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  offerLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  offerLink: { color: colors.cyan, fontSize: 10, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase' },
  sectionTitle: { ...typography.sectionTitle, fontSize: 12 },
  mutedText: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 14,
  },
  textarea: { minHeight: 84, textAlignVertical: 'top' },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: { backgroundColor: colors.emerald, borderColor: colors.emerald },
  checkboxMark: { color: colors.onAccent, fontSize: 13, fontWeight: '900' },
  consentText: { flex: 1, color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  errorInline: { color: colors.danger, fontSize: 12 },
  errorText: { color: colors.danger, fontSize: 13, textAlign: 'center' },
  successBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    backgroundColor: colors.emeraldDark,
    padding: 14,
  },
  successText: { color: colors.emerald, fontSize: 13, fontWeight: '700' },
  inlineCenter: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  phaseCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    padding: 15,
    gap: 8,
  },
  phaseTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  phaseName: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.3,
    textTransform: 'uppercase',
  },
  phasePill: {
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  phasePillActive: { backgroundColor: colors.emeraldDark, borderColor: colors.emeraldBorder },
  phasePillIdle: { backgroundColor: colors.surface, borderColor: colors.borderStrong },
  phasePillText: { fontSize: 8, fontWeight: '900', letterSpacing: 0.9 },
  phasePillTextActive: { color: colors.emerald },
  phasePillTextIdle: { color: colors.textSubtle },
  phasePrice: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.5,
  },
  phaseDesc: { color: colors.textMuted, fontSize: 11.5, lineHeight: 17 },
  phaseButtonDisabled: { opacity: 0.45 },
}));
