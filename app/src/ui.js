import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';
export function TestBanner(){return <View style={s.banner}><Text style={s.bannerText}>TEST MODE · Sample prices · No real booking or payment</Text></View>;}
export function Button({title,onPress,secondary,disabled}){return <Pressable disabled={disabled} onPress={onPress} style={[s.btn,secondary&&s.btn2,disabled&&{opacity:0.55}]}><Text style={[s.btnText,secondary&&s.btnText2]}>{title}</Text></Pressable>;}
export function Card({children,onPress}){const C=onPress?Pressable:View;return <C onPress={onPress} style={s.card}>{children}</C>;}
export function Title({children}){return <Text style={s.title}>{children}</Text>;}
export function Muted({children}){return <Text style={s.muted}>{children}</Text>;}
const s=StyleSheet.create({
 banner:{backgroundColor:'#fff4d6',padding:8,alignItems:'center'},bannerText:{color:'#7a5a00',fontSize:12,fontWeight:'700',textAlign:'center'},
 btn:{backgroundColor:colors.navy,borderRadius:12,paddingVertical:14,paddingHorizontal:16,alignItems:'center',marginTop:12},
 btn2:{backgroundColor:'#fff',borderWidth:1,borderColor:colors.navy},btnText:{color:'#fff',fontSize:16,fontWeight:'700'},btnText2:{color:colors.navy},
 card:{backgroundColor:colors.card,borderRadius:16,padding:16,marginBottom:12,borderWidth:1,borderColor:colors.border},
 title:{fontSize:24,fontWeight:'800',color:colors.navy,marginBottom:6},muted:{color:colors.muted,fontSize:14,lineHeight:20}
});
