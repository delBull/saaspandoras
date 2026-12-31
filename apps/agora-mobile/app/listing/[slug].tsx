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
import { useLocalSearchParams } from 'expo-router';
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
  VERIFICATION_LABELS,
  type CatalogItem,
} from '@/src/api/agora';
import { isFavoriteListing, toggleFavoriteListing } from '@/src/storage/favorites';
import { colors, radius } from '@/src/theme';

const UTM_KEYS = ['gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

function param(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

export default function ListingDetail() {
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
        if (active) setError('No fue posible cargar esta ficha.');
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

  async function handleToggleFavorite() {
    if (!slug) return;
    const next = await toggleFavoriteListing(slug);
    setFavorite(next.includes(slug.trim().toLowerCase()));
  }

  async function submitLead() {
    if (!listing || leadState === 'loading') return;
    if (!form.name.trim() || !form.email.trim() || !form.consent) {
      setLeadState('error');
      setLeadError('Completa tu nombre, correo y acepta el contacto.');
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
      setLeadError('No pudimos registrar tu solicitud. Intenta de nuevo o escríbenos.');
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
        <Text style={styles.errorText}>{error || 'Ficha no disponible.'}</Text>
      </View>
    );
  }

  const links = listing.links;
  const externalLinks: Array<{ label: string; url: string; target: string }> = [];
  if (links.web) externalLinks.push({ label: listing.cta.label || 'Visitar portal', url: links.web, target: 'web' });
  if (links.iosAppStore) externalLinks.push({ label: 'App Store', url: links.iosAppStore, target: 'iosAppStore' });
  if (links.googlePlay) externalLinks.push({ label: 'Google Play', url: links.googlePlay, target: 'googlePlay' });
  if (links.deepLink) externalLinks.push({ label: 'Abrir en app', url: links.deepLink, target: 'deepLink' });

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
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
            {MARKETPLACE_CATEGORY_LABELS[listing.category]?.es ?? listing.category}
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
            ) : (
              <Text style={styles.mutedText}>Esta ficha aún no tiene enlace de acceso verificado.</Text>
            )}
            <Pressable style={styles.secondaryButton} onPress={() => void shareListing()}>
              <Text style={styles.secondaryButtonText}>Compartir ficha</Text>
            </Pressable>
          </View>

          <Text style={styles.meta}>
            tenant /{listing.tenantSlug} · {listing.platforms.join(' · ') || 'web'} · v{listing.version}
          </Text>
          <Pressable
            style={[styles.favoriteButton, favorite && styles.favoriteButtonActive]}
            onPress={() => void handleToggleFavorite()}
          >
            <Text style={[styles.favoriteText, favorite && styles.favoriteTextActive]}>
              {favorite ? '★ Guardado en favoritos' : '☆ Guardar en favoritos'}
            </Text>
          </Pressable>
        </View>

        {catalogItem ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Oferta y evidencia</Text>
            <View style={styles.offerRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.offerLabel}>Tipo</Text>
                <Text style={styles.offerValue}>
                  {PRODUCT_NATURE_LABELS[catalogItem.productNature]}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.offerLabel}>Precio / acceso</Text>
                <Text style={styles.offerValue}>{catalogItem.pricing.formatted}</Text>
              </View>
            </View>
            {catalogItem.verificationFlags.length > 0 ? (
              <View style={styles.badgesRow}>
                {catalogItem.verificationFlags.map((flag) => (
                  <View key={flag} style={styles.badge}>
                    <Text style={styles.badgeText}>{VERIFICATION_LABELS[flag]}</Text>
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
                  <Text style={styles.offerLink}>Contrato en Base ↗</Text>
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
              Cómo participar: revisa la evidencia, solicita información o due diligence y el
              equipo del tenant te comparte el proceso de acceso. Agora no garantiza rendimientos;
              revisa los términos del proyecto.
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Solicitar información</Text>
          <Text style={styles.mutedText}>
            Déjanos tus datos y el equipo de {listing.title} te contacta por correo. Sin compromiso.
          </Text>

          {leadState === 'success' ? (
            <View style={styles.successBox}>
              <Text style={styles.successText}>Solicitud recibida. Te responden por correo.</Text>
            </View>
          ) : (
            <>
              <TextInput
                value={form.name}
                onChangeText={(name) => setForm({ ...form, name })}
                placeholder="Nombre"
                placeholderTextColor={colors.textSubtle}
                style={styles.input}
                autoComplete="name"
              />
              <TextInput
                value={form.email}
                onChangeText={(email) => setForm({ ...form, email })}
                placeholder="Correo"
                placeholderTextColor={colors.textSubtle}
                style={styles.input}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
              <TextInput
                value={form.phone}
                onChangeText={(phone) => setForm({ ...form, phone })}
                placeholder="WhatsApp (opcional)"
                placeholderTextColor={colors.textSubtle}
                style={styles.input}
                keyboardType="phone-pad"
              />
              <TextInput
                value={form.message}
                onChangeText={(message) => setForm({ ...form, message })}
                placeholder="¿Qué te gustaría saber? (opcional)"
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
                  Acepto que {listing.title} ({listing.tenantSlug}) me contacte por correo sobre esta
                  solicitud. Puedo darme de baja cuando quiera.
                </Text>
              </Pressable>

              {leadError ? <Text style={styles.errorInline}>{leadError}</Text> : null}

              <Pressable
                style={[styles.secondaryButton, leadState === 'loading' && { opacity: 0.6 }]}
                onPress={() => void submitLead()}
                disabled={leadState === 'loading'}
              >
                <Text style={styles.secondaryButtonText}>
                  {leadState === 'loading' ? 'Enviando...' : 'Enviar solicitud'}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 48, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 20 },
  coverWrap: {
    height: 190,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cover: { width: '100%', height: '100%' },
  coverFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  coverFallbackText: { color: colors.textSubtle, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.4 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 10,
  },
  category: { color: colors.emerald, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.2 },
  title: { color: colors.white, fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  tagline: { color: colors.textMuted, fontSize: 13 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: {
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    backgroundColor: colors.emeraldDark,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { color: colors.emerald, fontSize: 10, fontWeight: '600' },
  description: { color: colors.text, fontSize: 14, lineHeight: 21 },
  links: { gap: 8, marginTop: 4 },
  primaryButton: {
    backgroundColor: colors.emerald,
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: { color: colors.onAccent, fontSize: 14, fontWeight: '800' },
  secondaryButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryButtonText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  meta: { color: colors.textSubtle, fontSize: 11, marginTop: 4 },
  offerRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  offerLabel: { color: colors.textSubtle, fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  offerValue: { color: colors.white, fontSize: 14, fontWeight: '700', marginTop: 2 },
  favoriteButton: {
    marginTop: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingVertical: 9,
    alignItems: 'center',
  },
  favoriteButtonActive: {
    borderColor: colors.emeraldBorder,
    backgroundColor: colors.emeraldDark,
  },
  favoriteText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  favoriteTextActive: { color: colors.emerald },
  offerLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  offerLink: { color: colors.emerald, fontSize: 12, fontWeight: '600' },
  sectionTitle: { color: colors.white, fontSize: 16, fontWeight: '700' },
  mutedText: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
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
    padding: 12,
  },
  successText: { color: colors.emerald, fontSize: 13, fontWeight: '600' },
});
