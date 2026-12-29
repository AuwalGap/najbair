import React, { useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, formatNGN } from './theme';
import { Button, Card, Muted, TestBanner, Title } from './ui';
import { createBooking } from './api';

export function Splash(){return <View style={s.splash}><Text style={s.logo}>Najbair</Text><Text style={s.splashSub}>Hotels · Flights · Transfers in Saudi Arabia</Text></View>;}

export function AuthScreen({onDone}){
  const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [mode,setMode]=useState('login');
  return <ScrollView contentContainerStyle={s.page}><TestBanner/>
    <View style={s.hero}><Text style={s.heroTitle}>Welcome to Najbair</Text><Muted>Your journey to Saudi, made simple. Pay in Naira, one service at a time.</Muted></View>
    <Title>{mode==='login'?'Sign in':'Create account'}</Title>
    <TextInput style={s.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/>
    <TextInput style={s.input} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword}/>
    <Button title={mode==='login'?'Sign in (test)':'Create account (test)'} onPress={()=>onDone({name:email||'Najbair Traveller',email})}/>
    <Button secondary title="Continue as guest" onPress={()=>onDone({name:'Guest',email:''})}/>
    <Button secondary title={mode==='login'?'New here? Create account':'Already have account? Sign in'} onPress={()=>setMode(mode==='login'?'signup':'login')}/>
    <Muted>Forgot password will connect to the real backend later.</Muted>
  </ScrollView>;
}

export function HomeScreen({go}){
  const items=[['hotels','Hotels','Makkah · Madinah · Jeddah · Riyadh'],['flights','Flights','Nigeria to Jeddah, Madinah and Riyadh'],['transfers','Transfers','Airport, intercity and Ziyarat rides']];
  return <ScrollView contentContainerStyle={s.page}><TestBanner/>
    <View style={s.hero}><Text style={s.heroTitle}>Where are you going?</Text><Muted>Book one service now. Add another later under My Trips.</Muted></View>
    {items.map(([key,title,sub])=><Card key={key} onPress={()=>go('list',{kind:key})}><Text style={s.cardTitle}>{title}</Text><Muted>{sub}</Muted><Text style={s.link}>Search {title} →</Text></Card>)}
    <Card><Text style={s.cardTitle}>Pay in Naira</Text><Muted>Checkout shows one clear Naira total before you pay.</Muted></Card>
  </ScrollView>;
}

export function ListScreen({kind,items,go}){
  const [q,setQ]=useState('');
  const filtered=useMemo(()=>items.filter(i=>(i.title+i.subtitle).toLowerCase().includes(q.toLowerCase())),[items,q]);
  const heading={hotels:'Hotels',flights:'Flights',transfers:'Transfers'}[kind];
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>{heading}</Title>
    <TextInput style={s.input} placeholder={'Search '+heading.toLowerCase()} value={q} onChangeText={setQ}/>
    {filtered.map(i=><Card key={i.id} onPress={()=>go('detail',{item:i})}><Text style={s.cardTitle}>{i.title}</Text><Muted>{i.subtitle}</Muted><Muted>{i.meta}</Muted><Text style={s.price}>{formatNGN(i.priceNGN)}</Text></Card>)}
    {!filtered.length&&<Muted>No sample result found.</Muted>}
  </ScrollView>;
}

export function DetailScreen({item,go}){
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>{item.title}</Title><Muted>{item.subtitle}</Muted>
    <Card><Text style={s.price}>{formatNGN(item.priceNGN)}</Text><Muted>{item.meta}</Muted><Text style={s.body}>{item.details}</Text></Card>
    <Button title="Reserve this one service" onPress={()=>go('checkout',{item})}/>
    <Button secondary title="Back" onPress={()=>go('home')}/>
  </ScrollView>;
}

export function CheckoutScreen({item,onBooked,go}){
  const [name,setName]=useState(''); const [phone,setPhone]=useState(''); const [email,setEmail]=useState('');
  const [method,setMethod]=useState('Bank transfer'); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  async function pay(){
    if(!name||!phone){setError('Please enter traveller name and phone.');return;}
    setBusy(true); setError('');
    try{const b=await createBooking({service:item, traveller:{name,phone,email}, paymentMethod:method, amountNGN:item.priceNGN}); onBooked(b);}
    catch(e){setError(e.message);} finally{setBusy(false);}
  }
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>Checkout</Title><Muted>One service at a time. You can book the next service later.</Muted>
    <Card><Text style={s.cardTitle}>{item.title}</Text><Muted>{item.subtitle}</Muted><Text style={s.price}>{formatNGN(item.priceNGN)}</Text></Card>
    <TextInput style={s.input} placeholder="Traveller full name" value={name} onChangeText={setName}/>
    <TextInput style={s.input} placeholder="Phone / WhatsApp" keyboardType="phone-pad" value={phone} onChangeText={setPhone}/>
    <TextInput style={s.input} placeholder="Email (optional)" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/>
    <Text style={s.label}>Pay in Naira with</Text>
    {['Bank transfer','Card','USSD','OPay'].map(m=><Card key={m} onPress={()=>setMethod(m)}><Text style={s.body}>{method===m?'● ':'○ '}{m} (test)</Text></Card>)}
    {!!error&&<Text style={s.error}>{error}</Text>}
    <Button title={busy?'Please wait…':'Pay '+formatNGN(item.priceNGN)+' (test)'} onPress={pay}/>
    <Button secondary title="Cancel" onPress={()=>go('home')}/>
  </ScrollView>;
}

export function TripsScreen({bookings,go}){
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>My Trips</Title>
    {!bookings.length&&<><Muted>No trips yet. Book a hotel, flight or transfer first.</Muted><Button title="Start booking" onPress={()=>go('home')}/></>}
    {bookings.map((b,i)=><Card key={b.reference||i}><Text style={s.cardTitle}>{b.service?.title||'Najbair booking'}</Text><Muted>{b.service?.subtitle||''}</Muted><Text style={s.body}>Reference: {b.reference}</Text><Text style={s.body}>Status: {b.status||'TEST CONFIRMED'}</Text><Text style={s.price}>{formatNGN(b.amountNGN)}</Text></Card>)}
  </ScrollView>;
}

export function ProfileScreen({user,onLogout}){
  const rows=['Personal information','Saved travellers','Favourites','Payment methods','Currency: NGN','Language: English','Notifications','Terms','Privacy policy','App version 0.1.0 (test)'];
  return <ScrollView contentContainerStyle={s.page}><TestBanner/><Title>Profile</Title>
    <Card><Text style={s.cardTitle}>{user?.name||'Guest'}</Text><Muted>{user?.email||'Guest account'}</Muted></Card>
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
 label:{fontSize:16,fontWeight:'800',color:colors.navy,marginVertical:8},error:{color:colors.danger,marginVertical:8}
});
