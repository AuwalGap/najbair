import React, { useEffect, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { colors } from './src/theme';
import { mockCatalog } from './src/mock';
import { fetchCatalog } from './src/api';
import { AuthScreen, CheckoutScreen, DetailScreen, HomeScreen, ListScreen, ProfileScreen, Splash, SupportScreen, TripsScreen } from './src/screens';

export default function App(){
  const [splash,setSplash]=useState(true); const [user,setUser]=useState(null);
  const [route,setRoute]=useState({name:'home',params:{}}); const [catalog,setCatalog]=useState(mockCatalog);
  const [bookings,setBookings]=useState([]);
  useEffect(()=>{const t=setTimeout(()=>setSplash(false),1100); fetchCatalog().then(c=>{if(c&&c.hotels)setCatalog(c);}); return ()=>clearTimeout(t);},[]);
  const go=(name,params={})=>setRoute({name,params});
  if(splash)return <><StatusBar style="light"/><Splash/></>;
  if(!user)return <SafeAreaView style={s.root}><StatusBar style="dark"/><AuthScreen onDone={u=>{setUser(u);go('home');}}/></SafeAreaView>;
  let screen=null;
  if(route.name==='home')screen=<HomeScreen go={go}/>;
  else if(route.name==='list')screen=<ListScreen kind={route.params.kind} items={catalog[route.params.kind]||[]} go={go}/>;
  else if(route.name==='detail')screen=<DetailScreen item={route.params.item} go={go}/>;
  else if(route.name==='checkout')screen=<CheckoutScreen item={route.params.item} go={go} onBooked={b=>{setBookings([b,...bookings]);go('trips');}}/>;
  else if(route.name==='trips')screen=<TripsScreen bookings={bookings} go={go}/>;
  else if(route.name==='profile')screen=<ProfileScreen user={user} onLogout={()=>{setUser(null);go('home');}}/>;
  else if(route.name==='support')screen=<SupportScreen/>;
  const tabs=[['home','Home'],['trips','Trips'],['support','Support'],['profile','Profile']];
  return <SafeAreaView style={s.root}><StatusBar style="dark"/><View style={s.main}>{screen}</View>
    <View style={s.tabs}>{tabs.map(([name,label])=><Pressable key={name} style={s.tab} onPress={()=>go(name)}><Text style={[s.tabText,route.name===name&&s.active]}>{label}</Text></Pressable>)}</View>
  </SafeAreaView>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:colors.bg},main:{flex:1},
 tabs:{flexDirection:'row',backgroundColor:'#fff',borderTopWidth:1,borderTopColor:colors.border,paddingVertical:10},
 tab:{flex:1,alignItems:'center'},tabText:{fontSize:14,color:colors.muted,fontWeight:'600'},active:{color:colors.navy,fontWeight:'800'}
});
