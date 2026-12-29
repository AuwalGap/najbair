import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, formatNGN } from './theme';
import { Button, Card, Muted, TestBanner, Title } from './ui';
import { COLD_START_HINT, createBookingFromQuote, createQuote, fetchTripsAndBookings, getToken, login, register } from './api';

export function Splash(){return <View style={s.splash}><Text style={s.logo}>Najbair</Text><Text style={s.splashSub}>Hotels · Flights · Transfers in Saudi Arabia</Text></View>;}

export function AuthScreen({onDone}){
  const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [mode,setMode]=useState('login'); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  async function submit(){
    if(mode==='signup'&&!name.trim()){setError('Please enter your full name.');return;}
    if(!email.trim()||password.length<8){setError('Enter email and a password of 8+ characters.');return;}
    setBusy(true); setError('');
    try{
      const user=mode==='signup'
        ? await register({name:name.trim(),email:email.trim(),password})
        : await login({email:email.trim(),password});
      onDone(user);
    }catch(e){setError(e.message);} finally{setBusy(false);}
  }
  return <ScrollView contentContainerStyle={s.page}><TestBanner/>
    <View style={s.hero}><Text style={s.heroTitle}>Welcome to Najbair</Text><Muted>Your journey to Saudi, made simple. Pay in Naira, one service at a time.</Muted></View>
    <Title>{mode==='login'?'Sign in':'Create account'}</Title>
    {mode==='signup'&&<TextInput style={s.input} placeholder="Full name" value={name} onChangeText={setName}/>}
    <TextInput style={s.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/>
    <TextInput style={s.input} placeholder="Password (8+ characters)" secureTextEntry value={password} onChangeText={setPassword}/>
    {!!error&&<Text style={s.error}>{error}</Text>}
    {busy&&<><ActivityIndicator color={colors.navy}/><Muted>{COLD_START_HINT}</Muted></>}
    <Button disabled={busy} title={busy?'Please wait…':(mode==='login'?'Sign in':'Create account')} onPress={submit}/>
    <Button secondary title="Continue as guest (browse sample prices)" onPress={()=>onDone({name:'Guest',email:'',guest:true})}/>
    <Button secondary title={mode==='login'?'New here? Create account':'Already have account? Sign in'} onPress={()=>{setMode(mode==='login'?'signup':'login');setError('');}}/>
    <Muted>Real Najbair test account on our backend. Still TEST MODE: sample prices, no real payment. Forgot password comes later.</Muted>
  </ScrollView>;
}

export function HomeScreen({go,catalogSource,onRetryCatalog}){
  const items=[['hotels','Hotels','Makkah · Madinah · Jeddah · Riyadh'],['flights','Flights','Nigeria to Jeddah, Madinah and Riyadh'],['transfers','Transfers','Airport, intercity and Ziyarat rides']];
  return <ScrollView contentContainerStyle={s.page}><TestBanner/>
    <View style={s.hero}><Text style={s.heroTitle}>Where are you going?</Text><Muted>Book one service now. Add another later under My Trips.</Muted></View>
    {catalogSource==='offline'
      ? <Card><Text style={s.cardTitle}>Offline sample prices</Text><Muted>Showing saved sample prices — backend catalogue not loaded yet (guest mode or server waking).</Muted>{!!onRetryCatalog&&<Button secondary title="Retry loading server prices" onPress={onRetryCatalog}/>}</Card>
      : <Card><Text style={s.cardTitle}>Server prices loaded</Text><Muted>Prices come from the Najbair backend and lock before booking. Still sample/test prices.</Muted></Card>}
    {items.map(([key,title,sub])=><Card key={key} onPress={()=>go('list',{kind:key})}><Text style={s.cardTitle}>{title}</Text><Muted>{sub}</Muted><Text style={s.link}>Search {title} →</Text></Card>)}
    <Card><Text style={s.cardTitle}>Pay in Naira</Text><Muted>Checkout shows one clear locked Naira total before you pay.</Muted></Card>
  </ScrollView>;
}

export function ListScreen({kind,items,go,catalogSource}){
  const [q,setQ]=useState('');
  const filtered=useMemo(()=>items.filter(i=>(i.title+i.subtitle).toLowerCase().includes(q.toLowerCase())),[items,q]);
  const heading={hotels:'Hotels',flights:'Flights',transfers:'Transfers'}[kind];
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>{heading}</Title>
    {catalogSource==='offline'&&<Muted>Offline sample prices — sign in / retry for server prices.</Muted>}
    <TextInput style={s.input} placeholder={'Search '+heading.toLowerCase()} value={q} onChangeText={setQ}/>
    {filtered.map(i=><Card key={i.id} onPress={()=>go('detail',{item:i})}><Text style={s.cardTitle}>{i.title}</Text><Muted>{i.subtitle}</Muted><Muted>{i.meta}</Muted><Text style={s.price}>{formatNGN(i.priceNGN)}</Text></Card>)}
    {!filtered.length&&<Muted>No sample result found.</Muted>}
  </ScrollView>;
}

export function DetailScreen({item,go}){
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>{item.title}</Title><Muted>{item.subtitle}</Muted>
    <Card><Text style={s.price}>{formatNGN(item.priceNGN)}</Text><Muted>{item.meta}</Muted><Text style={s.body}>{item.details}</Text>
    <Muted>Final price is locked by the backend at checkout — the app cannot change it.</Muted></Card>
    <Button title="Reserve this one service" onPress={()=>go('checkout',{item})}/>
    <Button secondary title="Back" onPress={()=>go('home')}/>
  </ScrollView>;
}

const QTY_LABEL={hotel:'Nights',flight:'Passengers',transfer:'Quantity'};

export function CheckoutScreen({item,onBooked,go}){
  const [name,setName]=useState(''); const [phone,setPhone]=useState(''); const [email,setEmail]=useState('');
  const [method,setMethod]=useState('Bank transfer'); const [quantity,setQuantity]=useState(1);
  const [quote,setQuote]=useState(null); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const signedIn=!!getToken();

  async function loadQuote(qty){
    if(!signedIn||!item.sku)return;
    setBusy(true); setError('');
    try{ setQuote(await createQuote({sku:item.sku,quantity:qty})); }
    catch(e){ setQuote(null); setError(e.message); }
    finally{ setBusy(false); }
  }
  useEffect(()=>{ loadQuote(1); },[]);
  function changeQty(delta){
    const qty=Math.min(30,Math.max(1,quantity+delta));
    setQuantity(qty); loadQuote(qty);
  }
  async function pay(){
    if(!signedIn){setError('Please sign in first — guest mode can only browse sample prices.');return;}
    if(!quote){setError('No locked price yet. Tap “Get locked price” first.');return;}
    if(!name||!phone){setError('Please enter traveller name and phone.');return;}
    setBusy(true); setError('');
    try{
      // Only quoteId + traveller details. Never send prices.
      const result=await createBookingFromQuote({quoteId:quote.id,details:{traveller:{name,phone,email},paymentMethodTest:method}});
      onBooked(result);
    }catch(e){
      setError(e.message);
      if(e.code==='quote_expired'||e.code==='quote_already_used'){ setQuote(null); }
    } finally{ setBusy(false); }
  }
  const lockedNGN=quote?Math.round(quote.customerAmountMinor/100):null;
  const expiry=quote?new Date(quote.expiresAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):null;
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>Checkout</Title><Muted>One service at a time. You can book the next service later.</Muted>
    <Card><Text style={s.cardTitle}>{item.title}</Text><Muted>{item.subtitle}</Muted>
      <Text style={s.price}>{lockedNGN!==null?formatNGN(lockedNGN):formatNGN(item.priceNGN)}</Text>
      {quote
        ? <Muted>🔒 Locked price from backend · valid until {expiry} · sample/test price</Muted>
        : <Muted>{signedIn?'Getting locked price from backend…':'Sign in to lock the backend price and book.'}</Muted>}
    </Card>
    <Text style={s.label}>{QTY_LABEL[item.type]||'Quantity'}: {quantity}</Text>
    <View style={s.row}>
      <View style={s.half}><Button secondary disabled={busy||quantity<=1} title="− Less" onPress={()=>changeQty(-1)}/></View>
      <View style={s.half}><Button secondary disabled={busy||quantity>=30} title="+ More" onPress={()=>changeQty(1)}/></View>
    </View>
    {!quote&&signedIn&&<Button secondary disabled={busy} title="Get locked price (retry)" onPress={()=>loadQuote(quantity)}/>}
    <TextInput style={s.input} placeholder="Traveller full name" value={name} onChangeText={setName}/>
    <TextInput style={s.input} placeholder="Phone / WhatsApp" keyboardType="phone-pad" value={phone} onChangeText={setPhone}/>
    <TextInput style={s.input} placeholder="Email (optional)" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/>
    <Text style={s.label}>Pay in Naira with (test — no real payment taken)</Text>
    {['Bank transfer','Card','USSD','OPay'].map(m=><Card key={m} onPress={()=>setMethod(m)}><Text style={s.body}>{method===m?'● ':'○ '}{m} (test)</Text></Card>)}
    {!!error&&<Text style={s.error}>{error}</Text>}
    {busy&&<><ActivityIndicator color={colors.navy}/><Muted>{COLD_START_HINT}</Muted></>}
    <Button disabled={busy||!quote} title={busy?'Please wait…':('Book '+(lockedNGN!==null?formatNGN(lockedNGN):'')+' (test, no payment)')} onPress={pay}/>
    <Button secondary title="Cancel" onPress={()=>go('home')}/>
  </ScrollView>;
}

function bookingCard(b,i){
  const title=b.title||b.service?.title||'Najbair booking';
  const amount=b.order?.customerAmountMinor??b.customerAmountMinor;
  return <Card key={b.id||b.reference||i}><Text style={s.cardTitle}>{title}</Text>
    <Text style={s.body}>Reference: {b.reference||'—'}</Text>
    <Text style={s.body}>Status: {b.status||'TEST'}</Text>
    {amount!==undefined&&amount!==null&&<Text style={s.price}>{formatNGN(Math.round(amount/100))}</Text>}
    {b.status==='pending_payment'&&<Muted>Test booking saved on backend. No real payment taken yet.</Muted>}
  </Card>;
}

export function TripsScreen({bookings,go}){
  const [remote,setRemote]=useState(null); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  async function refresh(){
    if(!getToken())return;
    setBusy(true); setError('');
    try{ const data=await fetchTripsAndBookings(); setRemote(data.bookings); }
    catch(e){ setError(e.message); }
    finally{ setBusy(false); }
  }
  useEffect(()=>{ refresh(); },[]);
  const list=remote!==null?remote:bookings;
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>My Trips</Title>
    {busy&&<><ActivityIndicator color={colors.navy}/><Muted>{COLD_START_HINT}</Muted></>}
    {!!error&&<><Text style={s.error}>{error}</Text><Button secondary title="Retry" onPress={refresh}/></>}
    {!getToken()&&<Muted>Guest mode: sign in to see backend bookings.</Muted>}
    {!list.length&&!busy&&<><Muted>No trips yet. Book a hotel, flight or transfer first.</Muted><Button title="Start booking" onPress={()=>go('home')}/></>}
    {list.map(bookingCard)}
    {!!getToken()&&<Button secondary disabled={busy} title="Refresh from backend" onPress={refresh}/>}
  </ScrollView>;
}

export function ProfileScreen({user,onLogout}){
  const rows=['Personal information','Saved travellers','Favourites','Payment methods','Currency: NGN','Language: English','Notifications','Terms','Privacy policy','App version 0.1.0 (test)'];
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>Profile</Title>
    <Card><Text style={s.cardTitle}>{user?.name||'Guest'}</Text><Muted>{user?.email||'Guest account'}</Muted>
    <Muted>{user?.guest?'Browsing sample prices only.':'Signed in to Najbair test backend.'}</Muted></Card>
    {rows.map(r=><Card key={r}><Text style={s.body}>{r}</Text></Card>)}
    <Button secondary title="Log out" onPress={onLogout}/>
  </ScrollView>;
}

export function SupportScreen(){
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>Support</Title>
    <Card><Text style={s.cardTitle}>Najbair and Sons LTD</Text><Muted>Hotels, flights and transfers in Saudi Arabia.</Muted></Card>
    <Button title="WhatsApp +234 7047170752" onPress={()=>Linking.openURL('https://wa.me/2347047170752')}/>
    <Button secondary title="Saudi office +966 54 202 3249" onPress={()=>Linking.openURL('tel:+966542023249')}/>
    <Button secondary title="Email Najbairr@gmail.com" onPress={()=>Linking.openURL('mailto:Najbairr@gmail.com')}/>
    <Card><Text style={s.cardTitle}>Help</Text><Muted>Book one service at a time. Keep your booking reference safe. Real payment and supplier confirmation will be connected after management approval.</Muted></Card>
  </ScrollView>;
}

const s=StyleSheet.create({
 page:{padding:16,paddingBottom:96,backgroundColor:colors.bg,minHeight:'100%'},
 splash:{flex:1,backgroundColor:colors.navy,alignItems:'center',justifyContent:'center',padding:24},
 logo:{color:'#fff',fontSize:44,fontWeight:'800'},splashSub:{color:colors.gold,fontSize:16,marginTop:8,textAlign:'center'},
 hero:{backgroundColor:colors.navy,borderRadius:18,padding:20,marginVertical:14},heroTitle:{color:'#fff',fontSize:26,fontWeight:'800',marginBottom:6},
 input:{backgroundColor:'#fff',borderWidth:1,borderColor:colors.border,borderRadius:12,paddingHorizontal:14,height:50,fontSize:16,marginBottom:12,color:colors.text},
 cardTitle:{fontSize:18,fontWeight:'800',color:colors.navy,marginBottom:4},price:{fontSize:20,fontWeight:'800',color:colors.navy,marginTop:8},
 link:{color:colors.navy2,fontWeight:'700',marginTop:8},body:{fontSize:15,color:colors.text,lineHeight:21,marginTop:6},
 label:{fontSize:16,fontWeight:'800',color:colors.navy,marginVertical:8},error:{color:colors.danger,marginVertical:8},
 row:{flexDirection:'row',gap:12},half:{flex:1}
});
