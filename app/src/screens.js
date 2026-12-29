import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, ImageBackground, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, formatNGN, imageForItem, images, radius, shadow } from './theme';
import { Button, Card, Chip, LogoTile, Muted, PillInput, SectionHead, Stars, TestBanner, Title } from './ui';
import { COLD_START_HINT, createBookingFromQuote, createQuote, fetchTripsAndBookings, getToken, login, register, testPayBooking } from './api';

const ratingFor = (item) => {
  const seed = String(item.title || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return (4.3 + (seed % 7) / 10).toFixed(1);
};
const amenitiesFor = (item) => {
  if (item.type === 'hotel') return ['Free Wi-Fi', 'Breakfast', '24/7 desk', 'Shuttle'];
  if (item.type === 'flight') return ['E-ticket', 'Baggage info at checkout', 'Naira payment'];
  return ['Fixed price', 'Meet & greet', 'Free cancellation*', '24/7 support'];
};
const priceSuffix = (item) => item.type === 'hotel' ? ' / night' : item.type === 'flight' ? ' / passenger' : ' fixed';

export function Splash() {
  return (
    <ImageBackground source={{ uri: images.makkah }} style={s.splash} resizeMode="cover">
      <View style={s.splashOverlay} />
      <View style={s.splashInner}>
        <LogoTile size={88} />
        <Text style={s.splashName}>Najbair</Text>
        <View style={s.goldRule} />
        <Text style={s.splashSub}>Hotels · Flights · Transfers{'\n'}in Saudi Arabia</Text>
        <Text style={s.splashTag}>Your journey to Saudi, made simple.</Text>
      </View>
    </ImageBackground>
  );
}

export function AuthScreen({ onDone }) {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false); const [remember, setRemember] = useState(true);
  const [mode, setMode] = useState('login'); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit() {
    if (mode === 'signup' && !name.trim()) { setError('Please enter your full name.'); return; }
    if (!email.trim() || password.length < 8) { setError('Enter email and a password of 8+ characters.'); return; }
    setBusy(true); setError('');
    try {
      const user = mode === 'signup'
        ? await register({ name: name.trim(), email: email.trim(), password })
        : await login({ email: email.trim(), password });
      onDone(user);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <ScrollView contentContainerStyle={s.authPage} showsVerticalScrollIndicator={false}>
      <View style={[s.blob, s.blobA]} /><View style={[s.blob, s.blobB]} /><View style={[s.blob, s.blobC]} />
      <TestBanner />
      <View style={s.authInner}>
        <View style={s.authLogoWrap}><LogoTile size={80} /></View>
        <Text style={s.authTitle}>{mode === 'login' ? 'Welcome Back' : 'Create Account'}</Text>
        <Text style={s.authSub}>{mode === 'login' ? 'Sign in to continue your journey' : 'Join Najbair — pay in Naira, travel with ease'}</Text>
        <View style={s.authForm}>
          {mode === 'signup' && <PillInput icon="◉" placeholder="Full name" value={name} onChangeText={setName} />}
          <PillInput icon="✉" placeholder="Email address" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
          <View style={s.pwWrap}>
            <PillInput icon="⚿" placeholder="Password (8+ characters)" secureTextEntry={!showPw} value={password} onChangeText={setPassword} style={s.pwInput} />
            <Pressable onPress={() => setShowPw(!showPw)} style={s.eye}><Text style={s.eyeText}>{showPw ? 'Hide' : 'Show'}</Text></Pressable>
          </View>
          <View style={s.authRow}>
            <Pressable onPress={() => setRemember(!remember)} style={s.remember}>
              <View style={[s.checkbox, remember && s.checkboxOn]}>{remember ? <Text style={s.checkMark}>✓</Text> : null}</View>
              <Text style={s.authRowText}>Remember me</Text>
            </Pressable>
            <Pressable onPress={() => setError('Forgot password comes soon — for now sign in or create account.')}><Text style={s.forgot}>Forgot password?</Text></Pressable>
          </View>
          {!!error && <View style={s.errorBox}><Text style={s.errorText}>{error}</Text></View>}
          {busy && <View style={s.busyRow}><ActivityIndicator color={colors.navy} /><Muted style={s.busyText}>{COLD_START_HINT}</Muted></View>}
          <Button arrow disabled={busy} title={busy ? 'Please wait…' : (mode === 'login' ? 'Sign In' : 'Create Account')} onPress={submit} />
          <View style={s.divider}><View style={s.dividerLine} /><Text style={s.dividerText}>OR CONTINUE WITH</Text><View style={s.dividerLine} /></View>
          <View style={s.socialRow}>
            <Pressable style={s.socialTile} onPress={() => setError('Google sign-in comes soon.')}><Text style={[s.socialGlyph, { color: '#4285f4' }]}>G</Text></Pressable>
            <Pressable style={s.socialTile} onPress={() => setError('Apple sign-in comes soon.')}><Text style={s.socialGlyph}></Text></Pressable>
            <Pressable style={[s.socialTile, s.socialGuest]} onPress={() => onDone({ name: 'Guest', email: '', guest: true })}><Text style={s.socialGuestText}>Guest</Text></Pressable>
          </View>
          <Pressable onPress={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }} style={s.switchMode}>
            <Text style={s.switchText}>{mode === 'login' ? "New here?  " : 'Already have an account?  '}<Text style={s.switchLink}>{mode === 'login' ? 'Create account' : 'Sign in'}</Text></Text>
          </Pressable>
          <Muted style={s.authNote}>Real Najbair test account on our backend. Still TEST MODE: sample prices, no real payment.</Muted>
        </View>
      </View>
    </ScrollView>
  );
}

const DESTINATIONS = [
  { name: 'Makkah', note: 'Near the Haram', img: images.makkah, kind: 'hotels' },
  { name: 'Madinah', note: 'Near Prophet Mosque', img: images.madinah, kind: 'hotels' },
  { name: 'Jeddah', note: 'Corniche & airport', img: images.jeddah, kind: 'hotels' },
  { name: 'Riyadh', note: 'Capital stays', img: images.riyadh, kind: 'hotels' },
];
const SERVICES = [
  { kind: 'hotels', label: 'Hotels', glyph: '⌂', note: 'Makkah · Madinah' },
  { kind: 'flights', label: 'Flights', glyph: '✈', note: 'Nigeria → Saudi' },
  { kind: 'transfers', label: 'Transfers', glyph: '⬢', note: 'Airport & Ziyarat' },
];

export function HomeScreen({ go, catalogSource, onRetryCatalog, user }) {
  const [query, setQuery] = useState('');
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.homePage}>
      <TestBanner />
      <ImageBackground source={{ uri: images.makkah }} style={s.hero} resizeMode="cover">
        <View style={s.heroOverlay} />
        <View style={s.heroRing} /><View style={s.heroRingSmall} />
        <View style={s.heroTop}>
          <View>
            <Text style={s.heroHello}>Assalamu alaikum{user && user.name && user.name !== 'Guest' ? ', ' + user.name.split(' ')[0] : ''}</Text>
            <Text style={s.heroBrand}>Najbair</Text>
          </View>
          <View style={s.heroBadge}><Text style={s.heroBadgeText}>₦ Naira</Text></View>
        </View>
        <Text style={s.heroTitle}>Your journey to Saudi,{'\n'}made simple.</Text>
        <Text style={s.heroSub}>Hotels, flights and transfers — pay in Naira, one service at a time.</Text>
      </ImageBackground>

      <View style={s.searchCard}>
        <PillInput icon="⌕" placeholder="Search Makkah, Madinah…" value={query} onChangeText={setQuery} style={s.searchInput} />
        <View style={s.searchMeta}>
          <View style={s.searchMetaItem}><Text style={s.searchMetaLabel}>DESTINATION</Text><Text style={s.searchMetaValue}>{query || 'Saudi Arabia'}</Text></View>
          <View style={s.searchMetaDivider} />
          <View style={s.searchMetaItem}><Text style={s.searchMetaLabel}>PAY WITH</Text><Text style={s.searchMetaValue}>Naira ₦</Text></View>
        </View>
        <Button arrow title="Search stays" onPress={() => go('list', { kind: 'hotels' })} />
      </View>

      <View style={s.pagePad}>
        <View style={s.serviceRow}>
          {SERVICES.map((sv) => (
            <Pressable key={sv.kind} onPress={() => go('list', { kind: sv.kind })} style={({ pressed }) => [s.serviceTile, pressed && s.pressed]}>
              <View style={s.serviceIcon}><Text style={s.serviceGlyph}>{sv.glyph}</Text></View>
              <Text style={s.serviceLabel}>{sv.label}</Text>
              <Text style={s.serviceNote}>{sv.note}</Text>
            </Pressable>
          ))}
        </View>

        <SectionHead title="Destinations" action="See hotels" onAction={() => go('list', { kind: 'hotels' })} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.destRow}>
          {DESTINATIONS.map((d) => (
            <Pressable key={d.name} onPress={() => go('list', { kind: d.kind })} style={s.destCard}>
              <Image source={{ uri: d.img }} style={s.destImg} resizeMode="cover" />
              <View style={s.destShade} />
              <View style={s.destText}><Text style={s.destName}>{d.name}</Text><Text style={s.destNote}>{d.note}</Text></View>
            </Pressable>
          ))}
        </ScrollView>

        <SectionHead title="Why Najbair" />
        <View style={s.offerCard}>
          <View style={s.offerIcon}><Text style={s.offerGlyph}>₦</Text></View>
          <View style={s.offerBody}>
            <Text style={s.offerTitle}>One locked Naira price</Text>
            <Muted>Backend locks your total before you pay — no surprise charges, no manual work.</Muted>
          </View>
        </View>
        <View style={s.trustRow}>
          {[['◈', 'Automatic booking'], ['⬢', 'Fixed transfer prices'], ['☏', '24/7 support']].map(([g, t]) => (
            <View key={t} style={s.trustItem}><Text style={s.trustGlyph}>{g}</Text><Text style={s.trustText}>{t}</Text></View>
          ))}
        </View>

        {catalogSource === 'offline'
          ? <Card style={s.statusCard}><Text style={s.cardTitle}>Offline sample prices</Text><Muted>Showing saved sample prices — backend catalogue not loaded yet (guest mode or server waking).</Muted>{!!onRetryCatalog && <Button secondary title="Retry loading server prices" onPress={onRetryCatalog} />}</Card>
          : <Card style={s.statusCard}><View style={s.statusRow}><View style={s.liveDot} /><Text style={s.cardTitle}>Server prices loaded</Text></View><Muted>Prices come from the Najbair backend and lock before booking. Still sample/test prices.</Muted></Card>}
      </View>
    </ScrollView>
  );
}

const LIST_META = {
  hotels: { heading: 'Hotels', sub: 'Stays near the Haram & beyond', img: images.hotel },
  flights: { heading: 'Flights', sub: 'Nigeria to Jeddah, Madinah & Riyadh', img: images.flight },
  transfers: { heading: 'Transfers', sub: 'Airport, intercity & Ziyarat rides', img: images.car },
};

function ItemCard({ item, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.itemCard, pressed && s.pressed]}>
      <View>
        <Image source={{ uri: imageForItem(item) }} style={s.itemImg} resizeMode="cover" />
        <View style={s.itemRating}><Stars rating={ratingFor(item)} /></View>
        <View style={s.itemSample}><Text style={s.itemSampleText}>SAMPLE</Text></View>
      </View>
      <View style={s.itemBody}>
        <Text style={s.itemTitle} numberOfLines={2}>{item.title}</Text>
        <Text style={s.itemSub}>{item.subtitle}</Text>
        <View style={s.amenRow}>
          {amenitiesFor(item).slice(0, 3).map((a) => <View key={a} style={s.amenChip}><Text style={s.amenText}>{a}</Text></View>)}
        </View>
        <View style={s.itemFoot}>
          <View>
            <Text style={s.itemPrice}>{formatNGN(item.priceNGN)}<Text style={s.itemPriceSuffix}>{priceSuffix(item)}</Text></Text>
            <Text style={s.itemMeta}>{item.meta}</Text>
          </View>
          <View style={s.itemArrow}><Text style={s.itemArrowText}>→</Text></View>
        </View>
      </View>
    </Pressable>
  );
}

export function ListScreen({ kind, items, go, catalogSource }) {
  const [q, setQ] = useState(''); const [filter, setFilter] = useState('All');
  const meta = LIST_META[kind] || LIST_META.hotels;
  const filters = useMemo(() => {
    const cities = ['Makkah', 'Madinah', 'Jeddah', 'Riyadh', 'Lagos', 'Abuja', 'Kano'];
    return ['All', ...cities.filter((c) => items.some((i) => (i.title + i.subtitle).includes(c)))];
  }, [items]);
  const filtered = useMemo(() => items.filter((i) =>
    (filter === 'All' || (i.title + i.subtitle).includes(filter)) &&
    (i.title + i.subtitle).toLowerCase().includes(q.toLowerCase())), [items, q, filter]);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.listPage}>
      <TestBanner />
      <ImageBackground source={{ uri: meta.img }} style={s.listHero} resizeMode="cover">
        <View style={s.heroOverlay} />
        <Pressable onPress={() => go('home')} style={s.backBtn}><Text style={s.backBtnText}>←</Text></Pressable>
        <Text style={s.listHeroTitle}>{meta.heading}</Text>
        <Text style={s.listHeroSub}>{meta.sub}</Text>
      </ImageBackground>
      <View style={s.pagePad}>
        <View style={s.listSearch}><PillInput icon="⌕" placeholder={'Search ' + meta.heading.toLowerCase()} value={q} onChangeText={setQ} style={s.noMargin} /></View>
        {catalogSource === 'offline' && <View style={s.offlineNote}><Text style={s.offlineText}>Offline sample prices — sign in / retry for server prices.</Text></View>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
          {filters.map((f) => <Chip key={f} label={f} active={filter === f} onPress={() => setFilter(f)} />)}
        </ScrollView>
        <Text style={s.resultCount}>{filtered.length} {filtered.length === 1 ? 'option' : 'options'} · sample prices</Text>
        {filtered.map((i) => <ItemCard key={i.id} item={i} onPress={() => go('detail', { item: i })} />)}
        {!filtered.length && <Card><Text style={s.cardTitle}>No sample result found</Text><Muted>Try another search or city.</Muted></Card>}
      </View>
    </ScrollView>
  );
}

export function DetailScreen({ item, go }) {
  return (
    <View style={s.flex}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.detailPage}>
        <TestBanner />
        <ImageBackground source={{ uri: imageForItem(item) }} style={s.detailHero} resizeMode="cover">
          <View style={s.heroOverlay} />
          <Pressable onPress={() => go('home')} style={s.backBtn}><Text style={s.backBtnText}>←</Text></Pressable>
          <View style={s.detailRating}><Stars rating={ratingFor(item)} /></View>
        </ImageBackground>
        <View style={s.detailSheet}>
          <Text style={s.detailTitle}>{item.title}</Text>
          <Text style={s.itemSub}>{item.subtitle}</Text>
          <View style={s.amenRow}>
            {amenitiesFor(item).map((a) => <View key={a} style={s.amenChip}><Text style={s.amenText}>{a}</Text></View>)}
          </View>
          <SectionHead title="About this service" />
          <Text style={s.body}>{item.details}</Text>
          <Text style={s.body}>{item.meta}. Book this one service now — add the next later under My Trips, spread out the way you like.</Text>
          <View style={s.lockNote}>
            <Text style={s.lockGlyph}>⚿</Text>
            <Text style={s.lockText}>Final price is locked by the backend at checkout — the app cannot change it.</Text>
          </View>
        </View>
      </ScrollView>
      <View style={s.stickyBar}>
        <View style={s.stickyPriceWrap}>
          <Text style={s.stickyPrice} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{formatNGN(item.priceNGN)}<Text style={s.itemPriceSuffix}>{priceSuffix(item)}</Text></Text>
          <Text style={s.itemMeta} numberOfLines={1}>Sample price · locks at checkout</Text>
        </View>
        <Pressable onPress={() => go('checkout', { item })} style={s.stickyBtn}><Text style={s.stickyBtnText}>Reserve</Text><Text style={s.stickyBtnArrow}>→</Text></Pressable>
      </View>
    </View>
  );
}

const QTY_LABEL = { hotel: 'Nights', flight: 'Passengers', transfer: 'Quantity' };

export function CheckoutScreen({ item, onBooked, go }) {
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [email, setEmail] = useState('');
  const [method, setMethod] = useState('Bank transfer'); const [quantity, setQuantity] = useState(1);
  const [quote, setQuote] = useState(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [created, setCreated] = useState(null); const [paid, setPaid] = useState(false);
  const signedIn = !!getToken();
  async function loadQuote(qty) {
    if (!signedIn || !item.sku) return;
    setBusy(true); setError('');
    try { setQuote(await createQuote({ sku: item.sku, quantity: qty })); }
    catch (e) { setQuote(null); setError(e.message); }
    finally { setBusy(false); }
  }
  useEffect(() => { loadQuote(1); }, []);
  function changeQty(delta) {
    const qty = Math.min(30, Math.max(1, quantity + delta));
    setQuantity(qty); loadQuote(qty);
  }
  async function pay() {
    if (!signedIn) { setError('Please sign in first — guest mode can only browse sample prices.'); return; }
    if (!quote) { setError('No locked price yet. Tap “Get locked price” first.'); return; }
    if (!name || !phone) { setError('Please enter traveller name and phone.'); return; }
    setBusy(true); setError('');
    try {
      const result = await createBookingFromQuote({ quoteId: quote.id, details: { traveller: { name, phone, email }, paymentMethodTest: method } });
      setCreated(result); // booking saved pending_payment; test-pay step below
    } catch (e) {
      setError(e.message);
      if (e.code === 'quote_expired' || e.code === 'quote_already_used') setQuote(null);
    } finally { setBusy(false); }
  }
  async function payTest() {
    if (!created || !created.booking) return;
    setBusy(true); setError('');
    try {
      const result = await testPayBooking(created.booking.id);
      setPaid(true);
      onBooked({ booking: { ...result.booking, order: result.order }, order: result.order });
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const lockedNGN = quote ? Math.round(quote.customerAmountMinor / 100) : null;
  const expiry = quote ? new Date(quote.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <View style={s.flex}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.checkoutPage}>
        <TestBanner />
        <View style={s.pagePad}>
          <View style={s.checkoutHead}>
            <Pressable onPress={() => go('detail', { item })} style={s.backBtnLight}><Text style={s.backBtnLightText}>←</Text></Pressable>
            <View><Title style={s.checkoutTitle}>Checkout</Title><Muted>One service at a time.</Muted></View>
          </View>
          <View style={s.steps}>
            {['Details', 'Locked price', 'Done'].map((label, i) => (
              <View key={label} style={s.step}>
                <View style={[s.stepDot, i < 2 && s.stepDotOn]}><Text style={[s.stepNum, i < 2 && s.stepNumOn]}>{i + 1}</Text></View>
                <Text style={[s.stepLabel, i < 2 && s.stepLabelOn]}>{label}</Text>
                {i < 2 && <View style={[s.stepLine, i < 1 && s.stepLineOn]} />}
              </View>
            ))}
          </View>

          <View style={s.summaryCard}>
            <Image source={{ uri: imageForItem(item) }} style={s.summaryImg} resizeMode="cover" />
            <View style={s.summaryBody}>
              <Text style={s.itemTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={s.itemSub}>{item.subtitle}</Text>
              <Text style={s.itemPrice}>{lockedNGN !== null ? formatNGN(lockedNGN) : formatNGN(item.priceNGN)}</Text>
            </View>
          </View>

          <View style={s.lockedBox}>
            <Text style={s.lockedGlyph}>⚿</Text>
            <View style={s.flex}>
              <Text style={s.lockedTitle}>{quote ? 'Price locked by backend' : signedIn ? 'Locking your price…' : 'Sign in to lock price'}</Text>
              <Muted>{quote ? `Valid until ${expiry} · sample/test price · app cannot change it` : signedIn ? 'Getting locked price from backend…' : 'Guest mode browses sample prices only.'}</Muted>
            </View>
            {busy && <ActivityIndicator color={colors.navy} />}
          </View>
          {!quote && signedIn && <Button secondary disabled={busy} title="Get locked price (retry)" onPress={() => loadQuote(quantity)} />}

          <SectionHead title={QTY_LABEL[item.type] || 'Quantity'} />
          <View style={s.stepper}>
            <Pressable disabled={busy || quantity <= 1} onPress={() => changeQty(-1)} style={[s.stepperBtn, (busy || quantity <= 1) && s.disabled]}><Text style={s.stepperGlyph}>−</Text></Pressable>
            <Text style={s.stepperValue}>{quantity}</Text>
            <Pressable disabled={busy || quantity >= 30} onPress={() => changeQty(1)} style={[s.stepperBtn, (busy || quantity >= 30) && s.disabled]}><Text style={s.stepperGlyph}>+</Text></Pressable>
            <Muted style={s.stepperNote}>Price re-locks when this changes</Muted>
          </View>

          <SectionHead title="Traveller details" />
          <PillInput icon="◉" placeholder="Traveller full name" value={name} onChangeText={setName} />
          <PillInput icon="☏" placeholder="Phone / WhatsApp" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
          <PillInput icon="✉" placeholder="Email (optional)" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />

          <SectionHead title="Pay in Naira" />
          <Muted style={s.payNote}>Test checkout — no real payment taken.</Muted>
          <View style={s.payGrid}>
            {['Bank transfer', 'Card', 'USSD', 'OPay'].map((m) => (
              <Pressable key={m} onPress={() => setMethod(m)} style={[s.payCard, method === m && s.payCardOn]}>
                <View style={[s.radio, method === m && s.radioOn]}>{method === m ? <View style={s.radioDot} /> : null}</View>
                <Text style={[s.payLabel, method === m && s.payLabelOn]}>{m}</Text>
                <Text style={s.payTest}>test</Text>
              </Pressable>
            ))}
          </View>
          {!!created && (
            <View style={s.lockedBox}>
              <Text style={s.lockedGlyph}>{paid ? '✓' : '₦'}</Text>
              <View style={s.flex}>
                <Text style={s.lockedTitle}>{paid ? 'Test paid ✓' : 'Booking saved: ' + (created.booking.reference || '')}</Text>
                <Muted>{paid ? 'Test money circle complete — supplier step is next. No real money moved.' : 'Now complete the test money circle. No real money moves.'}</Muted>
                {!paid && <Button arrow disabled={busy} title={'Pay test ' + formatNGN(lockedNGN || 0)} onPress={payTest} />}
                {!paid && <Button secondary disabled={busy} title="Pay later in My Trips" onPress={() => onBooked(created)} />}
              </View>
            </View>
          )}
          {!!error && <View style={s.errorBox}><Text style={s.errorText}>{error}</Text></View>}
          {busy && <View style={s.busyRow}><ActivityIndicator color={colors.navy} /><Muted style={s.busyText}>{COLD_START_HINT}</Muted></View>}
        </View>
      </ScrollView>
      <View style={s.stickyBar}>
        <View style={s.stickyPriceWrap}>
          <Text style={s.stickyPrice} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{lockedNGN !== null ? formatNGN(lockedNGN) : '—'}</Text>
          <Text style={s.itemMeta} numberOfLines={1}>{quote ? `Locked until ${expiry}` : 'Waiting for locked price'}</Text>
        </View>
        <Pressable disabled={busy || !quote || !!created} onPress={pay} style={[s.stickyBtn, (busy || !quote || !!created) && s.disabled]}>
          <Text style={s.stickyBtnText}>{busy ? 'Please wait…' : created ? 'Booked ✓' : 'Book (test)'}</Text><Text style={s.stickyBtnArrow}>→</Text>
        </Pressable>
      </View>
    </View>
  );
}

function QrPattern({ seed }) {
  const cells = [];
  let h = String(seed || 'NAJBAIR').split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 7);
  for (let i = 0; i < 49; i++) { h = (h * 1103515245 + 12345) % 2147483648; cells.push(h % 2 === 0); }
  return (
    <View style={s.qr}>
      {cells.map((on, i) => <View key={i} style={[s.qrCell, on && s.qrCellOn]} />)}
    </View>
  );
}

function VoucherCard({ b, index, onTestPay, paying }) {
  const title = b.title || (b.service && b.service.title) || 'Najbair booking';
  const amount = b.order && b.order.customerAmountMinor !== undefined ? b.order.customerAmountMinor : b.customerAmountMinor;
  const status = String(b.status || 'TEST').replace(/_/g, ' ');
  return (
    <View key={b.id || b.reference || index} style={s.voucher}>
      <View style={s.voucherHead}>
        <View style={s.flex}>
          <Text style={s.voucherBrand}>NAJBAIR</Text>
          <Text style={s.voucherTitle} numberOfLines={2}>{title}</Text>
        </View>
        <View style={s.statusPill}><Text style={s.statusText}>{status}</Text></View>
      </View>
      <View style={s.perforation}>
        <View style={[s.perfHole, s.perfLeft]} />
        <View style={s.perfLine} />
        <View style={[s.perfHole, s.perfRight]} />
      </View>
      <View style={s.voucherBody}>
        <View style={s.flex}>
          <Text style={s.voucherLabel}>BOOKING REFERENCE</Text>
          <Text style={s.voucherRef}>{b.reference || '—'}</Text>
          {amount !== undefined && amount !== null && <Text style={s.voucherAmount}>{formatNGN(Math.round(amount / 100))}</Text>}
          {b.status === 'pending_payment' && <Muted>Test booking saved on backend. No real payment taken yet.</Muted>}
          {b.status === 'paid_awaiting_supplier' && <Muted>✓ Test paid — awaiting supplier (test). No real money moved.</Muted>}
          {b.status === 'pending_payment' && amount !== undefined && amount !== null && !!onTestPay && (
            <Button arrow disabled={paying} title={paying ? 'Paying test…' : 'Pay test ' + formatNGN(Math.round(amount / 100))} onPress={() => onTestPay(b)} />
          )}
        </View>
        <QrPattern seed={b.reference} />
      </View>
    </View>
  );
}

export function TripsScreen({ bookings, go }) {
  const [remote, setRemote] = useState(null); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [payingId, setPayingId] = useState(null);
  async function refresh() {
    if (!getToken()) return;
    setBusy(true); setError('');
    try { const data = await fetchTripsAndBookings(); setRemote(data.bookings); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function payTest(b) {
    setPayingId(b.id); setError('');
    try {
      const result = await testPayBooking(b.id);
      setRemote((list) => (list || bookings).map((x) => x.id === b.id ? { ...result.booking, order: result.order } : x));
    } catch (e) { setError(e.message); }
    finally { setPayingId(null); }
  }
  useEffect(() => { refresh(); }, []);
  const list = remote !== null ? remote : bookings;
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.page}>
      <TestBanner />
      <View style={s.pagePad}>
        <Title>My Trips</Title>
        <Muted style={s.pageSub}>Each service booked on its own, kept together here.</Muted>
        {busy && <View style={s.busyRow}><ActivityIndicator color={colors.navy} /><Muted style={s.busyText}>{COLD_START_HINT}</Muted></View>}
        {!!error && <><View style={s.errorBox}><Text style={s.errorText}>{error}</Text></View><Button secondary title="Retry" onPress={refresh} /></>}
        {!getToken() && <Card><Text style={s.cardTitle}>Guest mode</Text><Muted>Sign in to see backend bookings.</Muted></Card>}
        {!list.length && !busy && (
          <View style={s.emptyCard}>
            <Image source={{ uri: images.madinah }} style={s.emptyImg} resizeMode="cover" />
            <Text style={s.cardTitle}>No trips yet</Text>
            <Muted style={s.emptyText}>Book a hotel, flight or transfer first — one service at a time.</Muted>
            <Button arrow title="Start booking" onPress={() => go('home')} />
          </View>
        )}
        {list.map((b, i) => <VoucherCard key={b.id || b.reference || i} b={b} index={i} onTestPay={getToken() ? payTest : null} paying={payingId === b.id} />)}
        {!!getToken() && <Button secondary disabled={busy} title="Refresh from backend" onPress={refresh} />}
      </View>
    </ScrollView>
  );
}

const PROFILE_ROWS = [
  ['◉', 'Personal information'], ['⬢', 'Saved travellers'], ['♥', 'Favourites'],
  ['▦', 'Payment methods'], ['₦', 'Currency: NGN'], ['◎', 'Language: English'],
  ['♪', 'Notifications'], ['§', 'Terms'], ['⚿', 'Privacy policy'],
];

export function ProfileScreen({ user, onLogout }) {
  const initials = (user && user.name ? user.name : 'Guest').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.page}>
      <TestBanner />
      <View style={s.pagePad}>
        <Title>Profile</Title>
        <View style={s.profileCard}>
          <View style={s.avatar}><Text style={s.avatarText}>{initials}</Text></View>
          <View style={s.flex}>
            <Text style={s.profileName}>{(user && user.name) || 'Guest'}</Text>
            <Text style={s.profileEmail}>{(user && user.email) || 'Guest account'}</Text>
            <View style={s.profilePill}><Text style={s.profilePillText}>{user && user.guest ? 'Browsing sample prices' : 'Signed in · test backend'}</Text></View>
          </View>
        </View>
        <View style={s.menuCard}>
          {PROFILE_ROWS.map(([glyph, label], i) => (
            <View key={label} style={[s.menuRow, i < PROFILE_ROWS.length - 1 && s.menuRowBorder]}>
              <View style={s.menuIcon}><Text style={s.menuGlyph}>{glyph}</Text></View>
              <Text style={s.menuLabel}>{label}</Text>
              <Text style={s.menuChevron}>›</Text>
            </View>
          ))}
        </View>
        <Muted style={s.versionText}>Najbair app version 1.0.0 (test)</Muted>
        <Button secondary title="Log out" onPress={onLogout} />
      </View>
    </ScrollView>
  );
}

export function SupportScreen() {
  const contacts = [
    ['✉', 'WhatsApp', '+234 7047170752', 'https://wa.me/2347047170752'],
    ['☏', 'Saudi office', '+966 54 202 3249', 'tel:+966542023249'],
    ['✉', 'Email', 'Najbairr@gmail.com', 'mailto:Najbairr@gmail.com'],
  ];
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.page}>
      <TestBanner />
      <View style={s.pagePad}>
        <Title>Support</Title>
        <Muted style={s.pageSub}>We are here before, during and after your journey.</Muted>
        <ImageBackground source={{ uri: images.mosque }} style={s.supportHero} resizeMode="cover">
          <View style={s.heroOverlay} />
          <Text style={s.supportHeroTitle}>Najbair and Sons LTD</Text>
          <Text style={s.supportHeroSub}>Hotels, flights and transfers in Saudi Arabia</Text>
        </ImageBackground>
        <View style={s.menuCard}>
          {contacts.map(([glyph, label, value, url], i) => (
            <Pressable key={label} onPress={() => Linking.openURL(url)} style={[s.menuRow, i < contacts.length - 1 && s.menuRowBorder]}>
              <View style={s.menuIcon}><Text style={s.menuGlyph}>{glyph}</Text></View>
              <View style={s.flex}><Text style={s.menuLabel}>{label}</Text><Muted>{value}</Muted></View>
              <Text style={s.menuChevron}>›</Text>
            </Pressable>
          ))}
        </View>
        <Card>
          <Text style={s.cardTitle}>How booking works</Text>
          <Muted>Book one service at a time and keep your booking reference safe. Price locks on the backend before payment. Real payment and supplier confirmation connect after management approval.</Muted>
        </Card>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.995 }] },
  disabled: { opacity: 0.45 },
  noMargin: { marginBottom: 0 },
  page: { paddingBottom: 110, backgroundColor: colors.bg, minHeight: '100%' },
  pagePad: { paddingHorizontal: 20, paddingBottom: 44 },
  pageSub: { marginBottom: 18 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.ink, marginBottom: 4 },
  body: { fontSize: 15, color: colors.text, lineHeight: 22, marginTop: 6 },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: 13, marginVertical: 10 },
  errorText: { color: colors.danger, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 10 },
  busyText: { flex: 1 },

  splash: { flex: 1, backgroundColor: colors.navy },
  splashOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,18,48,0.62)' },
  splashInner: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  splashName: { color: '#fff', fontSize: 46, fontWeight: '800', letterSpacing: -1, marginTop: 22 },
  goldRule: { width: 54, height: 3, borderRadius: 2, backgroundColor: colors.gold, marginVertical: 16 },
  splashSub: { color: '#e8eef7', fontSize: 16, lineHeight: 24, textAlign: 'center', fontWeight: '600' },
  splashTag: { color: colors.goldSoft, fontSize: 14, marginTop: 14, fontStyle: 'italic' },

  authPage: { flexGrow: 1, backgroundColor: '#f7fafc', paddingBottom: 44 },
  blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(1,138,190,0.10)' },
  blobA: { width: 320, height: 320, top: -130, right: -110 },
  blobB: { width: 240, height: 240, top: 300, left: -130, backgroundColor: 'rgba(200,162,74,0.13)' },
  blobC: { width: 160, height: 160, bottom: -60, right: -40 },
  authInner: { paddingHorizontal: 26, paddingTop: 34, alignItems: 'stretch' },
  authLogoWrap: { alignItems: 'center', marginBottom: 24 },
  authTitle: { fontSize: 32, fontWeight: '800', color: colors.ink, textAlign: 'center', letterSpacing: -0.6 },
  authSub: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 8, marginBottom: 28 },
  authForm: {},
  pwWrap: { position: 'relative' },
  pwInput: { paddingRight: 64 },
  eye: { position: 'absolute', right: 16, top: 15, padding: 4 },
  eyeText: { color: colors.navy2, fontWeight: '700', fontSize: 13.5 },
  authRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2, marginBottom: 6 },
  remember: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: { width: 21, height: 21, borderRadius: 6, borderWidth: 1.5, borderColor: colors.border, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  checkMark: { color: '#fff', fontSize: 12, fontWeight: '800' },
  authRowText: { fontSize: 14, color: colors.text, fontWeight: '600' },
  forgot: { fontSize: 14, color: colors.navy2, fontWeight: '700' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 24 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 11, letterSpacing: 1.6, color: colors.faint, fontWeight: '800' },
  socialRow: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  socialTile: { width: 62, height: 62, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow.card },
  socialGlyph: { fontSize: 26, fontWeight: '800', color: colors.ink },
  socialGuest: { width: 86, backgroundColor: colors.navy },
  socialGuestText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  switchMode: { alignItems: 'center', marginTop: 26, padding: 6 },
  switchText: { fontSize: 14.5, color: colors.muted },
  switchLink: { color: colors.navy, fontWeight: '800' },
  authNote: { textAlign: 'center', marginTop: 14, fontSize: 12.5 },

  homePage: { paddingBottom: 110, backgroundColor: colors.bg },
  hero: { minHeight: 296, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 58, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.navy },
  heroOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,18,48,0.45)' },
  heroTop: { position: 'absolute', top: 20, left: 22, right: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroHello: { color: colors.goldSoft, fontSize: 13.5, fontWeight: '700' },
  heroBrand: { color: '#fff', fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  heroBadge: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 7 },
  heroBadgeText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  heroTitle: { color: '#fff', fontSize: 31, lineHeight: 37, fontWeight: '800', letterSpacing: -0.6 },
  heroSub: { color: '#dbe7f5', fontSize: 15, lineHeight: 21, marginTop: 10, maxWidth: 340 },
  searchCard: { marginHorizontal: 20, marginTop: -40, backgroundColor: '#fff', borderRadius: radius.xl, padding: 18, ...shadow.lift },
  searchInput: { marginBottom: 14 },
  searchMeta: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  searchMetaItem: { flex: 1 },
  searchMetaDivider: { width: 1, height: 34, backgroundColor: colors.line, marginHorizontal: 14 },
  searchMetaLabel: { fontSize: 10.5, letterSpacing: 1.4, color: colors.faint, fontWeight: '800' },
  searchMetaValue: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 3 },
  serviceRow: { flexDirection: 'row', gap: 12, marginTop: 20 },
  serviceTile: { flex: 1, backgroundColor: '#fff', borderRadius: radius.lg, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center', ...shadow.card },
  serviceIcon: { width: 50, height: 50, borderRadius: 17, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  serviceGlyph: { color: colors.gold, fontSize: 23, fontWeight: '800' },
  serviceLabel: { fontSize: 15, fontWeight: '800', color: colors.ink },
  serviceNote: { fontSize: 11.5, color: colors.muted, marginTop: 3, textAlign: 'center' },
  destRow: { gap: 14, paddingRight: 4, paddingBottom: 6 },
  destCard: { width: 168, height: 218, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.navy, ...shadow.card },
  destImg: { width: '100%', height: '100%' },
  destShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 96, backgroundColor: 'rgba(0,18,48,0.55)' },
  destText: { position: 'absolute', left: 16, bottom: 14, right: 12 },
  destName: { color: '#fff', fontSize: 20, fontWeight: '800' },
  destNote: { color: colors.goldSoft, fontSize: 12.5, marginTop: 2 },
  offerCard: { flexDirection: 'row', gap: 14, backgroundColor: '#fff', borderRadius: radius.lg, padding: 18, ...shadow.card },
  offerIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  offerGlyph: { fontSize: 24, fontWeight: '800', color: colors.goldDeep },
  offerBody: { flex: 1 },
  offerTitle: { fontSize: 16.5, fontWeight: '800', color: colors.ink, marginBottom: 4 },
  trustRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  trustItem: { flex: 1, alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 6, ...shadow.soft },
  trustGlyph: { color: colors.goldDeep, fontSize: 18, fontWeight: '800', marginBottom: 5 },
  trustText: { fontSize: 11.5, fontWeight: '700', color: colors.text, textAlign: 'center' },
  statusCard: { marginTop: 16 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.success },

  listPage: { paddingBottom: 110, backgroundColor: colors.bg },
  listHero: { minHeight: 190, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 26, justifyContent: 'flex-end', backgroundColor: colors.navy },
  backBtn: { position: 'absolute', top: 18, left: 20, width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center', ...shadow.soft },
  backBtnText: { fontSize: 19, fontWeight: '800', color: colors.navy },
  listHeroTitle: { color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  listHeroSub: { color: '#dbe7f5', fontSize: 14.5, marginTop: 5 },
  listSearch: { marginTop: -26, backgroundColor: '#fff', borderRadius: radius.pill, padding: 6, ...shadow.lift },
  offlineNote: { backgroundColor: colors.warnBg, borderRadius: radius.md, padding: 12, marginTop: 14 },
  offlineText: { color: colors.warnText, fontSize: 13.5, fontWeight: '700' },
  filterRow: { gap: 2, paddingVertical: 16, paddingRight: 6 },
  resultCount: { fontSize: 13, color: colors.muted, fontWeight: '700', marginBottom: 12 },
  itemCard: { backgroundColor: '#fff', borderRadius: radius.xl, overflow: 'hidden', marginBottom: 18, ...shadow.card },
  itemImg: { width: '100%', height: 188, backgroundColor: colors.navy3 },
  itemRating: { position: 'absolute', top: 14, right: 14 },
  itemSample: { position: 'absolute', top: 14, left: 14, backgroundColor: colors.gold, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  itemSampleText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, color: colors.navy },
  itemBody: { padding: 18 },
  itemTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  itemSub: { fontSize: 13.5, color: colors.muted, marginTop: 4 },
  amenRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12 },
  amenChip: { backgroundColor: '#eef3f8', borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 6 },
  amenText: { fontSize: 12, fontWeight: '700', color: colors.navy2 },
  itemFoot: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  itemPrice: { fontSize: 21, fontWeight: '800', color: colors.navy, letterSpacing: -0.3 },
  itemPriceSuffix: { fontSize: 13, fontWeight: '600', color: colors.muted },
  itemMeta: { fontSize: 12.5, color: colors.muted, marginTop: 3 },
  itemArrow: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  itemArrowText: { color: colors.gold, fontSize: 18, fontWeight: '800' },

  detailPage: { paddingBottom: 36, backgroundColor: colors.bg },
  detailHero: { height: 300, backgroundColor: colors.navy },
  detailRating: { position: 'absolute', right: 20, bottom: 44 },
  detailSheet: { marginTop: -30, marginHorizontal: 0, backgroundColor: colors.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 24 },
  detailTitle: { fontSize: 27, lineHeight: 33, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  lockNote: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.goldSoft, borderRadius: radius.md, padding: 15, marginTop: 20 },
  lockGlyph: { fontSize: 20, color: colors.goldDeep, fontWeight: '800' },
  lockText: { flex: 1, fontSize: 14, lineHeight: 20, color: '#5c4a14', fontWeight: '600' },
  stickyBar: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', paddingHorizontal: 18, paddingVertical: 13, borderTopWidth: 1, borderTopColor: colors.line, ...shadow.lift },
  stickyPriceWrap: { flex: 1, minWidth: 0 },
  stickyPrice: { fontSize: 21, fontWeight: '800', color: colors.navy, letterSpacing: -0.3 },
  stickyBtn: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.navy, borderRadius: radius.pill, paddingHorizontal: 22, paddingVertical: 15 },
  stickyBtnText: { color: '#fff', fontSize: 15.5, fontWeight: '800' },
  stickyBtnArrow: { color: colors.gold, fontSize: 16, fontWeight: '800' },

  checkoutPage: { paddingBottom: 40, backgroundColor: colors.bg },
  checkoutHead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18 },
  checkoutTitle: { marginBottom: 0 },
  backBtnLight: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow.soft },
  backBtnLightText: { fontSize: 19, fontWeight: '800', color: colors.navy },
  steps: { flexDirection: 'row', marginTop: 22, marginBottom: 6 },
  step: { flex: 1, alignItems: 'center', position: 'relative' },
  stepDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#e6eef6', alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  stepDotOn: { backgroundColor: colors.navy },
  stepNum: { fontWeight: '800', color: colors.muted, fontSize: 13.5 },
  stepNumOn: { color: colors.gold },
  stepLabel: { fontSize: 12, fontWeight: '700', color: colors.faint, marginTop: 7 },
  stepLabelOn: { color: colors.navy },
  stepLine: { position: 'absolute', top: 15, left: '62%', right: '-38%', height: 2, backgroundColor: colors.border },
  stepLineOn: { backgroundColor: colors.gold },
  summaryCard: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: radius.lg, overflow: 'hidden', marginTop: 16, ...shadow.card },
  summaryImg: { width: 112, minHeight: 128, backgroundColor: colors.navy3 },
  summaryBody: { flex: 1, padding: 16, justifyContent: 'center' },
  lockedBox: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: colors.successBg, borderRadius: radius.lg, padding: 16, marginTop: 14 },
  lockedGlyph: { fontSize: 22, color: colors.success, fontWeight: '800' },
  lockedTitle: { fontSize: 15.5, fontWeight: '800', color: colors.ink, marginBottom: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, ...shadow.soft },
  stepperBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  stepperGlyph: { color: '#fff', fontSize: 22, fontWeight: '800' },
  stepperValue: { fontSize: 21, fontWeight: '800', color: colors.ink, minWidth: 30, textAlign: 'center' },
  stepperNote: { flex: 1, fontSize: 12.5 },
  payNote: { marginTop: -6, marginBottom: 12 },
  payGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  payCard: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 16 },
  payCardOn: { borderColor: colors.navy, backgroundColor: '#f2f7fc' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.navy },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.gold },
  payLabel: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  payLabelOn: { color: colors.navy },
  payTest: { fontSize: 11, color: colors.faint, fontWeight: '700' },

  voucher: { backgroundColor: '#fff', borderRadius: radius.xl, marginBottom: 18, overflow: 'hidden', ...shadow.card },
  voucherHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: colors.navy, padding: 20 },
  voucherBrand: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 2.4 },
  voucherTitle: { color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 6, lineHeight: 23 },
  statusPill: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 6 },
  statusText: { color: '#fff', fontSize: 11.5, fontWeight: '800', textTransform: 'capitalize' },
  perforation: { flexDirection: 'row', alignItems: 'center', marginTop: -1 },
  perfHole: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.bg },
  perfLeft: { marginLeft: -11 },
  perfRight: { marginRight: -11 },
  perfLine: { flex: 1, borderTopWidth: 1.5, borderStyle: 'dashed', borderTopColor: colors.border },
  voucherBody: { flexDirection: 'row', gap: 16, padding: 20, paddingTop: 12, alignItems: 'center' },
  voucherLabel: { fontSize: 10.5, letterSpacing: 1.6, color: colors.faint, fontWeight: '800' },
  voucherRef: { fontSize: 20, fontWeight: '800', color: colors.ink, letterSpacing: 0.4, marginTop: 4 },
  voucherAmount: { fontSize: 19, fontWeight: '800', color: colors.navy, marginTop: 8, marginBottom: 4 },
  qr: { width: 86, height: 86, flexDirection: 'row', flexWrap: 'wrap', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, padding: 5, borderRadius: 10 },
  qrCell: { width: 10.4, height: 10.4, borderRadius: 1.5 },
  qrCellOn: { backgroundColor: colors.navy },
  emptyCard: { backgroundColor: '#fff', borderRadius: radius.xl, padding: 18, ...shadow.card },
  emptyImg: { width: '100%', height: 170, borderRadius: radius.lg, marginBottom: 16, backgroundColor: colors.navy3 },
  emptyText: { marginBottom: 6 },

  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: colors.navy, borderRadius: radius.xl, padding: 20, marginBottom: 16, ...shadow.lift },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 23, fontWeight: '800', color: colors.navy },
  profileName: { color: '#fff', fontSize: 20, fontWeight: '800' },
  profileEmail: { color: '#c9d9ec', fontSize: 14, marginTop: 3 },
  heroRing: { position: 'absolute', width: 300, height: 300, borderRadius: 150, borderWidth: 1.5, borderColor: 'rgba(200,162,74,0.35)', top: -150, right: -90 },
  heroRingSmall: { position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', top: -90, right: -30 },
  profilePill: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5, marginTop: 9 },
  profilePillText: { color: colors.goldSoft, fontSize: 11.5, fontWeight: '800' },
  menuCard: { backgroundColor: '#fff', borderRadius: radius.xl, paddingHorizontal: 18, marginBottom: 16, ...shadow.card },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  menuIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#eef3f8', alignItems: 'center', justifyContent: 'center' },
  menuGlyph: { fontSize: 18, fontWeight: '800', color: colors.navy2 },
  menuLabel: { flex: 1, fontSize: 15.5, fontWeight: '700', color: colors.text },
  menuChevron: { fontSize: 22, color: colors.faint, fontWeight: '600' },
  versionText: { textAlign: 'center', marginBottom: 4, fontSize: 12.5 },
  supportHero: { minHeight: 170, borderRadius: radius.xl, overflow: 'hidden', padding: 22, justifyContent: 'flex-end', backgroundColor: colors.navy, marginBottom: 16 },
  supportHeroTitle: { color: '#fff', fontSize: 23, fontWeight: '800' },
  supportHeroSub: { color: '#dbe7f5', fontSize: 14, marginTop: 5 },
});
