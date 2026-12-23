import React,{useEffect,useRef} from "react";
import {Animated,Pressable,StyleSheet,Text,View} from "react-native";
import Svg,{Circle,Defs,Ellipse,G,Line,Path,Polygon,RadialGradient,Rect,Stop} from "react-native-svg";
import {THEMES,type ThemeId,type Theme} from "./settings";
import {breathingScale,type Session} from "./session";

const starPoints=Array.from({length:64},(_,i)=>({x:(i*83.37+19)%400,y:(i*127.69+23)%820,r:i%11===0?1.65:i%4===0?1.05:.65,opacity:.18+((i*37)%57)/100}));
export function Galaxy({theme}:{theme:Theme}) {
 return <View style={[StyleSheet.absoluteFill,{backgroundColor:theme.bg}]} pointerEvents="none" accessible={false}>
   <Svg width="100%" height="100%" viewBox="0 0 400 820" preserveAspectRatio="xMidYMid slice">
    <Defs>
      <RadialGradient id="galaxy1" cx="47%" cy="37%" rx="62%" ry="51%"><Stop offset="0" stopColor={theme.glow} stopOpacity=".23"/><Stop offset="1" stopColor={theme.bg} stopOpacity="0"/></RadialGradient>
      <RadialGradient id="galaxy2" cx="75%" cy="77%" rx="50%" ry="34%"><Stop offset="0" stopColor={theme.secondary} stopOpacity=".095"/><Stop offset="1" stopColor={theme.bg} stopOpacity="0"/></RadialGradient>
    </Defs>
    <Rect width="400" height="820" fill={theme.bg}/><Rect width="400" height="820" fill="url(#galaxy1)"/><Rect width="400" height="820" fill="url(#galaxy2)"/>
    {starPoints.map((p,i)=><Circle key={i} cx={p.x} cy={p.y} r={p.r} fill={theme.text} opacity={p.opacity}/>)}
   </Svg>
 </View>;
}
const hex=(radius:number,rot=Math.PI/6,center=150)=>Array.from({length:6},(_,i)=>[center+radius*Math.cos(rot+i*Math.PI/3),center+radius*Math.sin(rot+i*Math.PI/3)].join(",")).join(" ");
function cloud(radius:number,rotate=0){
 return Array.from({length:121},(_,i)=>{const a=i/120*2*Math.PI+rotate;const r=radius*(1+.145*Math.cos(5*a+rotate*2)+.055*Math.sin(3*a));return [150+r*Math.cos(a),150+r*Math.sin(a)].join(",")}).join(" ");
}
function Shape({variant,theme,secondary=false}:{variant:ThemeId;theme:Theme;secondary?:boolean}){
 const primary=secondary?theme.secondary:theme.primary,accent=secondary?theme.primary:theme.secondary;
 return <Svg width="100%" height="100%" viewBox="0 0 300 300">
  <Defs><RadialGradient id="breatheGlow"><Stop offset="0" stopColor={primary} stopOpacity=".20"/><Stop offset="1" stopColor={primary} stopOpacity="0"/></RadialGradient></Defs>
  <Circle cx="150" cy="150" r="143" fill="url(#breatheGlow)"/>
  {variant==="orbit"?<>
    {[105,82,60].map((r,i)=><Circle key={r} cx="150" cy="150" r={r} fill="none" stroke={primary} strokeWidth={i===1?2.3:1.5} opacity={.35+i*.2}/>)}
    {[-36,33].map((rot,i)=><G key={rot} rotation={rot} origin="150,150">
      <Ellipse cx="150" cy="150" rx="136" ry="49" stroke={accent} fill="none" strokeWidth="1.8" opacity=".8"/>
      <Circle cx={i?32:269} cy={i?175:125} r="4" fill={theme.text}/>
    </G>)}
    <Circle cx="150" cy="150" r="21" fill={primary} fillOpacity=".22" stroke={primary} strokeWidth="1.5"/>
  </>:variant==="nebula"?<>
    {[108,88,68,46].map((r,i)=><Polygon key={r} points={cloud(r,.18*i)} fill={i===0?accent:"none"} fillOpacity=".07" stroke={primary} strokeWidth={i===1?2.4:1.5} opacity={.33+.18*i} strokeLinejoin="round"/>)}
    <Circle cx="150" cy="150" r="12" fill={primary} opacity=".82"/>
  </>:<>
    {[128,105,79,51].map((r,i)=><Polygon key={r} points={hex(r,Math.PI/6+(i%2 ? .04 : 0))} fill={i===1?primary:"none"} fillOpacity=".06" stroke={primary} strokeWidth={i===1?2.5:1.5} opacity={.38+i*.16} strokeLinejoin="round"/>)}
    {Array.from({length:6},(_,i)=>{const a=Math.PI/6+i*Math.PI/3;return <G key={i}><Line x1="150" y1="150" x2={150+79*Math.cos(a)} y2={150+79*Math.sin(a)} stroke={accent} opacity=".4"/><Circle cx={150+128*Math.cos(a)} cy={150+128*Math.sin(a)} r="3.3" fill={theme.text}/><Circle cx={150+105*Math.cos(a)} cy={150+105*Math.sin(a)} r="2.5" fill={primary}/></G>})}
    <Circle cx="150" cy="150" r="5" fill={primary}/>
  </>}
 </Svg>;
}
export function ThemeSwatch({variant,size=46}:{variant:ThemeId;size?:number}){
 const theme=THEMES[variant];return <View style={{width:size,height:size,borderRadius:12,backgroundColor:theme.bg,borderWidth:1,borderColor:theme.border,overflow:"hidden"}}><Shape variant={variant} theme={theme}/></View>
}
export function HeroButton({theme,variant,onPress,reduced=false}:{theme:Theme;variant:ThemeId;onPress:()=>void;reduced?:boolean}) {
 const scale=useRef(new Animated.Value(1)).current;
 return <Pressable onPress={onPress} onPressIn={()=>{if(!reduced)Animated.timing(scale,{toValue:.96,duration:100,useNativeDriver:true}).start();}} onPressOut={()=>{if(!reduced)Animated.timing(scale,{toValue:1,duration:160,useNativeDriver:true}).start();}} accessibilityRole="button" accessibilityLabel="Дыхательное упражнение. Начать настройку" style={styles.hero}>
  <Animated.View style={[styles.heroVisual,{transform:[{scale}]}]}>
   <Shape variant={variant} theme={theme}/>
   <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Svg width="100%" height="100%" viewBox="0 0 300 300"><Polygon points={hex(105)} fill={theme.bg} fillOpacity=".97" stroke={theme.primary} strokeWidth="2.5" strokeLinejoin="round"/></Svg>
   </View>
   <View style={styles.heroLabel} pointerEvents="none">
     <Text style={{color:theme.text,fontWeight:"800",fontSize:19,textAlign:"center"}}>Дыхательное{"\n"}упражнение</Text>
     <Text style={{color:theme.primary,fontSize:14,fontWeight:"700",marginTop:11}}>Начать →</Text>
   </View>
  </Animated.View>
 </Pressable>;
}
export const BreathVisual=React.memo(function BreathVisual({session,theme,reduced,diameter=280}:{session:Session;theme:Theme;reduced:boolean;diameter?:number}){
 const scale=useRef(new Animated.Value(breathingScale(session,performance.now(),reduced))).current;
 useEffect(()=>{
   let frame:number|undefined;
   const moving=!reduced&&["inhale","exhale","recoveryInhale","recoveryExhale"].includes(session.phase);
   const draw=()=>{
     scale.setValue(breathingScale(session,performance.now(),reduced));
     if(moving)frame=requestAnimationFrame(draw);
   };
   draw();
   return()=>{if(frame!==undefined)cancelAnimationFrame(frame);};
 },[session,reduced,scale]);
 return <View style={[styles.breathViewport,{height:diameter}]} accessible={false}>
   <Animated.View style={[styles.breathObject,{width:diameter,height:diameter,transform:[{scale}]}]}><Shape variant={session.config.animation} theme={theme} secondary={session.phase==="exhale"||session.phase==="recoveryExhale"}/></Animated.View>
 </View>
});
const styles=StyleSheet.create({
 hero:{width:"100%",alignItems:"center",justifyContent:"center",height:300},
 heroVisual:{width:"100%",maxWidth:330,aspectRatio:1,alignItems:"center",justifyContent:"center"},
 heroLabel:{position:"absolute",alignItems:"center",justifyContent:"center"},
 breathViewport:{width:"100%",height:280,alignItems:"center",justifyContent:"center"},
 breathObject:{width:280,height:280}
});
