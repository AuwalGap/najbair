import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { colors, radius, shadow } from './src/theme';
import { mockCatalog } from './src/mock';
import { clearSession, fetchCatalog } from './src/api';
import { AuthScreen, CheckoutScreen, DetailScreen, HomeScreen, ListScreen, ProfileScreen, Splash, SupportScreen, TripsScreen } from './src/screens';

const TABS = [
  ['home', 'Home', '⌂'],
  ['trips', 'Trips', '▦'],
  ['support', 'Support', '☏'],
  ['profile', 'Profile', '◉'],
];
const TAB_FOR_ROUTE = { home: 'home', list: 'home', detail: 'home', checkout: 'home', trips: 'trips', support: 'support', profile: 'profile' };

export default function App() {
  const [splash, setSplash] = useState(true);
  const [user, setUser] = useState(null);
  const [route, setRoute] = useState({ name: 'home', params: {} });
  const [catalog, setCatalog] = useState({ ...mockCatalog, source: 'offline' });
  const [bookings, setBookings] = useState([]);
  const go = (name, params = {}) => setRoute({ name, params });
  const loadCatalog = useCallback(async () => { const c = await fetchCatalog(); if (c && c.hotels) setCatalog(c); }, []);
  useEffect(() => { const t = setTimeout(() => setSplash(false), 1400); return () => clearTimeout(t); }, []);

  if (splash) return <View style={s.frame}><StatusBar style="light" /><View style={s.column}><Splash /></View></View>;
  if (!user) return (
    <SafeAreaView style={s.frame}><StatusBar style="dark" />
      <View style={s.column}><AuthScreen onDone={(u) => { setUser(u); go('home'); loadCatalog(); }} /></View>
    </SafeAreaView>
  );

  let screen = null;
  if (route.name === 'home') screen = <HomeScreen go={go} user={user} catalogSource={catalog.source} onRetryCatalog={loadCatalog} />;
  else if (route.name === 'list') screen = <ListScreen kind={route.params.kind} items={catalog[route.params.kind] || []} go={go} catalogSource={catalog.source} />;
  else if (route.name === 'detail') screen = <DetailScreen item={route.params.item} go={go} />;
  else if (route.name === 'checkout') screen = <CheckoutScreen item={route.params.item} go={go} onBooked={(result) => { const b = result.booking ? { ...result.booking, order: result.order } : result; setBookings([b, ...bookings]); go('trips'); }} />;
  else if (route.name === 'trips') screen = <TripsScreen bookings={bookings} go={go} />;
  else if (route.name === 'profile') screen = <ProfileScreen user={user} onLogout={() => { clearSession(); setUser(null); setBookings([]); setCatalog({ ...mockCatalog, source: 'offline' }); go('home'); }} />;
  else if (route.name === 'support') screen = <SupportScreen />;

  const activeTab = TAB_FOR_ROUTE[route.name] || 'home';
  return (
    <SafeAreaView style={s.frame}><StatusBar style="dark" />
      <View style={s.column}>
        <View style={s.main}>{screen}</View>
        <View style={s.tabWrap}>
          <View style={s.tabs}>
            {TABS.map(([name, label, glyph]) => {
              const active = activeTab === name;
              return (
                <Pressable key={name} onPress={() => go(name)} style={[s.tab, active && s.tabActive]}>
                  <Text style={[s.tabGlyph, active && s.tabGlyphActive]}>{glyph}</Text>
                  <Text style={[s.tabText, active && s.tabTextActive]}>{label}</Text>
                  {active ? <View style={s.tabDot} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  frame: { flex: 1, backgroundColor: '#dfe9f2', alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: 520, backgroundColor: colors.bg, ...shadow.lift },
  main: { flex: 1 },
  tabWrap: { paddingHorizontal: 16, paddingBottom: 14, paddingTop: 6, backgroundColor: colors.bg },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: radius.xl, padding: 8, ...shadow.lift },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 20, gap: 2 },
  tabActive: { backgroundColor: colors.navy },
  tabGlyph: { fontSize: 19, fontWeight: '800', color: colors.faint, lineHeight: 22 },
  tabGlyphActive: { color: colors.gold },
  tabText: { fontSize: 11.5, fontWeight: '700', color: colors.muted },
  tabTextActive: { color: '#fff' },
  tabDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gold, marginTop: 1 },
});
