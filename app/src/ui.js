import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, shadow } from './theme';

export function TestBanner() {
  return (
    <View style={s.banner}>
      <View style={s.bannerDot} />
      <Text style={s.bannerText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>TEST MODE · Sample prices · No real booking/payment</Text>
    </View>
  );
}

export function Button({ title, onPress, secondary, disabled, arrow }) {
  return (
    <Pressable disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, secondary && s.btn2, disabled && s.disabled, pressed && !disabled && s.pressed]}>
      <Text style={[s.btnText, secondary && s.btnText2]}>{title}</Text>
      {arrow && !secondary ? <View style={s.arrowBadge}><Text style={s.arrowText}>→</Text></View> : null}
    </Pressable>
  );
}

export function Card({ children, onPress, style }) {
  const C = onPress ? Pressable : View;
  return <C onPress={onPress} style={[s.card, style]}>{children}</C>;
}

export function Title({ children, style }) { return <Text style={[s.title, style]}>{children}</Text>; }
export function Muted({ children, style }) { return <Text style={[s.muted, style]}>{children}</Text>; }
export function SectionHead({ title, action, onAction }) {
  return (
    <View style={s.sectionHead}>
      <Text style={s.sectionTitle}>{title}</Text>
      {action ? <Pressable onPress={onAction}><Text style={s.sectionAction}>{action}</Text></Pressable> : null}
    </View>
  );
}

export function PillInput({ icon, style, ...props }) {
  return (
    <View style={[s.pillWrap, style]}>
      {icon ? <Text style={s.pillIcon}>{icon}</Text> : null}
      <TextInput {...props} placeholderTextColor={colors.faint} style={s.pillInput} />
    </View>
  );
}

export function Chip({ label, active, onPress }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipActive]}>
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Stars({ rating }) {
  return (
    <View style={s.stars}>
      <Text style={s.starGlyph}>★</Text>
      <Text style={s.starText}>{rating}</Text>
    </View>
  );
}

export function LogoTile({ size = 76, dark }) {
  return (
    <View style={[s.logoTile, { width: size, height: size, borderRadius: size * 0.3 }, dark && s.logoTileDark]}>
      <Text style={[s.logoLetter, { fontSize: size * 0.46 }]}>N</Text>
      <View style={s.logoLine} />
    </View>
  );
}

const s = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: colors.warnBg, paddingVertical: 7, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#f0dfae' },
  bannerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold },
  bannerText: { flexShrink: 1, color: colors.warnText, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.2, includeFontPadding: false },
  btn: { backgroundColor: colors.navy, borderRadius: radius.pill, minHeight: 54, paddingVertical: 15, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 12, ...shadow.card },
  btn2: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, shadowOpacity: 0.04 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  btnText: { color: '#fff', fontSize: 15.5, fontWeight: '700', letterSpacing: 0.2 },
  btnText2: { color: colors.navy },
  arrowBadge: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: colors.navy, fontSize: 16, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 18, marginBottom: 14, ...shadow.card },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink, letterSpacing: -0.4, marginBottom: 6 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  sectionAction: { fontSize: 13.5, fontWeight: '700', color: colors.navy2 },
  pillWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#eef3f8', borderRadius: radius.pill, paddingHorizontal: 18, minHeight: 54, marginBottom: 12, borderWidth: 1, borderColor: '#e6eef6' },
  pillIcon: { fontSize: 16, color: colors.faint, marginRight: 10 },
  pillInput: { flex: 1, fontSize: 15.5, color: colors.ink, paddingVertical: 14, outlineStyle: 'none' },
  chip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, marginRight: 8 },
  chipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { fontSize: 13.5, fontWeight: '700', color: colors.muted },
  chipTextActive: { color: '#fff' },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,27,72,0.82)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  starGlyph: { color: colors.gold, fontSize: 12 },
  starText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
  logoTile: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow.lift },
  logoTileDark: { backgroundColor: colors.navy },
  logoLetter: { fontWeight: '800', color: colors.navy, letterSpacing: -1, lineHeight: 40 },
  logoLine: { width: 26, height: 3, borderRadius: 2, backgroundColor: colors.gold, marginTop: 2 },
});
