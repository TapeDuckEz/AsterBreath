import React,{useEffect,useRef,useState} from "react";
import {Animated,Easing,Image,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions,type ImageSourcePropType} from "react-native";
import Svg,{Path,Rect,Circle} from "react-native-svg";
import type {Theme} from "./settings";
import type {Achievement,AchievementId} from "./achievements";

const images:Record<AchievementId,ImageSourcePropType>={
 first:require("../assets/achievements/first.png"),three:require("../assets/achievements/three.png"),
 days5:require("../assets/achievements/days5.png"),days10:require("../assets/achievements/days10.png"),
 rhythm:require("../assets/achievements/rhythm.png"),journal:require("../assets/achievements/journal.png"),
 return:require("../assets/achievements/return.png"),explore:require("../assets/achievements/explore.png"),
 orbit:require("../assets/achievements/orbit.png"),nebula:require("../assets/achievements/nebula.png"),
 constellation:require("../assets/achievements/constellation.png"),allThemes:require("../assets/achievements/allThemes.png"),
};
const titleFont=Platform.select({android:"serif",ios:"Georgia",default:"Georgia, serif"});
function Lock({color}:{color:string}){
 return <Svg width={16} height={19} viewBox="0 0 16 19"><Path d="M4 8V5a4 4 0 0 1 8 0v3" fill="none" stroke={color} strokeWidth={1.5}/><Rect x="1.5" y="7.5" width="13" height="10" rx="3" fill="none" stroke={color}/><Circle cx="8" cy="12" r="1" fill={color}/></Svg>;
}
function Medal({id,size,locked=false}:{id:AchievementId;size:number;locked?:boolean}){
 return <Image source={images[id]} resizeMode="contain" accessible={false} style={{width:size,height:size,opacity:locked?.28:1}}/>;
}
export function AchievementGrid({achievements,theme,reduced=false}:{achievements:Achievement[];theme:Theme;reduced?:boolean}){
 const {width}=useWindowDimensions(),count=achievements.filter(a=>a.unlocked).length,columns=width<360?2:3;
 const [selected,setSelected]=useState<AchievementId|null>(null);
 const selectedAchievement=achievements.find(a=>a.id===selected);
 const rows=Array.from({length:Math.ceil(achievements.length/columns)},(_,i)=>achievements.slice(i*columns,(i+1)*columns));
 return <View style={{gap:12}}>
  <View style={[styles.panel,{backgroundColor:theme.panel,borderColor:theme.border}]}><Text style={{color:theme.muted,fontSize:13}}>Открыто</Text><Text style={{color:theme.primary,fontSize:25,fontWeight:"800"}}>{count} из {achievements.length}</Text><View style={[styles.progress,{backgroundColor:theme.border}]}><View style={{height:8,borderRadius:6,backgroundColor:theme.primary,width:`${count/achievements.length*100}%` as `${number}%`}}/></View></View>
  {rows.map((row,i)=><View key={i} style={styles.row}>{row.map(a=><Pressable key={a.id} onPress={()=>setSelected(a.id)} accessibilityRole="button" accessibilityLabel={a.title+(a.unlocked?". Получено":". Закрыто")+". "+a.detail} style={[styles.card,{backgroundColor:a.unlocked?theme.panel:theme.bg,borderColor:a.unlocked?theme.primary:theme.border}]}>
    {!a.unlocked&&<View style={styles.lock}><Lock color={theme.muted}/></View>}
    <Medal id={a.id} size={columns===2?94:82} locked={!a.unlocked}/>
    <Text numberOfLines={2} style={[styles.title,{fontFamily:a.unlocked?titleFont:undefined,color:a.unlocked?theme.text:theme.muted,fontSize:a.unlocked?14:12}]}>{a.title}</Text>
    <Text style={{color:theme.muted,fontSize:11,textAlign:"center"}}>{a.description}</Text>
    <Text style={{color:a.unlocked?theme.primary:theme.muted,fontSize:11,fontWeight:"700",textAlign:"center"}}>{a.unlocked?"Получено":a.goal>1?`${a.progress} / ${a.goal}`:"Закрыто"}</Text>
   </Pressable>)}{Array.from({length:columns-row.length},(_,j)=><View key={"empty"+j} style={{flex:1}}/>)}</View>)}
  {selectedAchievement&&<AchievementDetails achievement={selectedAchievement} theme={theme} reduced={reduced} onClose={()=>setSelected(null)}/>}

  <Text style={{color:theme.muted,fontSize:12,lineHeight:18,textAlign:"center"}}>Медали отмечают практику и разнообразие, не длительность задержки дыхания.</Text>
 </View>
}
function AchievementDetails({achievement:a,theme,reduced,onClose}:{achievement:Achievement;theme:Theme;reduced:boolean;onClose:()=>void}){
 const {width,height}=useWindowDimensions();
 const medalSize=Math.min(184,Math.max(100,width-150),Math.max(100,height*.32));
 const progress=a.goal>0?Math.min(1,a.progress/a.goal):0;
 return <Modal visible transparent animationType={reduced?"none":"fade"} onRequestClose={onClose} statusBarTranslucent>
   <View style={styles.modalRoot} accessibilityViewIsModal>
    <Pressable accessibilityLabel="Закрыть окно" accessible={false} onPress={onClose} style={[StyleSheet.absoluteFill,{backgroundColor:"rgba(4,8,18,.82)"}]}/>
    <View style={{width:"100%",maxWidth:420,maxHeight:Math.max(180,height-48)}} pointerEvents="box-none">
     <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={{maxHeight:Math.max(180,height-48),borderRadius:22}} contentContainerStyle={[styles.panel,{backgroundColor:theme.panel,borderColor:a.unlocked?theme.primary:theme.border,alignItems:"center",paddingVertical:20,paddingHorizontal:18,gap:12}]}>
      <Text accessibilityLiveRegion="polite" style={{color:a.unlocked?theme.primary:theme.muted,fontSize:12,fontWeight:"800",letterSpacing:.6,textAlign:"center"}}>{a.unlocked?"ДОСТИЖЕНИЕ ПОЛУЧЕНО":"ДОСТИЖЕНИЕ ЗАКРЫТО"}</Text>
      <View style={{width:medalSize,height:medalSize,alignItems:"center",justifyContent:"center"}}>
       <View pointerEvents="none" style={{position:"absolute",width:medalSize,height:medalSize,borderRadius:medalSize/2,borderWidth:1,borderColor:a.unlocked?theme.primary:theme.border,opacity:.65}}/>
       <View pointerEvents="none" style={{position:"absolute",width:medalSize*.86,height:medalSize*.86,borderRadius:medalSize*.43,borderWidth:1,borderColor:a.unlocked?theme.secondary:theme.border,opacity:.45}}/>
       <Medal id={a.id} size={medalSize} locked={!a.unlocked}/>
       {!a.unlocked&&<View style={{position:"absolute",bottom:9,right:8,padding:7,borderRadius:12,backgroundColor:theme.bg,borderWidth:1,borderColor:theme.border}}><Lock color={theme.muted}/></View>}
      </View>
      <Text accessibilityRole="header" style={{color:theme.text,fontFamily:a.unlocked?titleFont:undefined,fontSize:24,fontWeight:"700",textAlign:"center"}}>{a.title}</Text>
      <Text style={{color:theme.text,fontSize:15,lineHeight:22,textAlign:"center"}}>{a.detail}</Text>
      <View style={{width:"100%",gap:8}}>
       <Text style={{color:theme.muted,fontSize:13,textAlign:"center"}}>{a.unlocked?"Условие выполнено":`Прогресс: ${a.progress} из ${a.goal}`}</Text>
       <View style={[styles.progress,{backgroundColor:theme.border}]}><View style={{height:8,borderRadius:6,backgroundColor:theme.primary,width:`${progress*100}%` as `${number}%`}}/></View>
      </View>
      <Pressable accessibilityRole="button" onPress={onClose} style={[styles.revealButton,{backgroundColor:theme.primary,borderColor:theme.primary}]}><Text style={{color:theme.onPrimary,fontWeight:"800"}}>Закрыть</Text></Pressable>
     </ScrollView>
    </View>
   </View>
 </Modal>
}
export function AchievementReveal({achievements,theme,reduced,onCollection}:{achievements:Achievement[];theme:Theme;reduced:boolean;onCollection:()=>void}){
 const [index,setIndex]=useState(0);const a=achievements[Math.min(index,achievements.length-1)];
 const scale=useRef(new Animated.Value(reduced?1:.76)).current;
 const opacity=useRef(new Animated.Value(reduced?1:0)).current;
 useEffect(()=>{
  scale.stopAnimation();opacity.stopAnimation();
  if(reduced){scale.setValue(1);opacity.setValue(1);return;}
  scale.setValue(.76);opacity.setValue(0);
  const animation=Animated.parallel([Animated.timing(scale,{toValue:1,duration:600,easing:Easing.out(Easing.cubic),useNativeDriver:true}),Animated.timing(opacity,{toValue:1,duration:450,useNativeDriver:true})]);animation.start();return()=>animation.stop();
 },[a?.id,reduced,opacity,scale]);
 if(!a)return null;
 return <View style={[styles.panel,{borderColor:theme.primary,backgroundColor:theme.panel,alignItems:"center",paddingVertical:16}]}>
  <Text accessibilityLiveRegion="polite" style={{color:theme.primary,fontSize:12,fontWeight:"800",letterSpacing:.6}}>ДОСТИЖЕНИЕ ОТКРЫТО{achievements.length>1?` · ${index+1}/${achievements.length}`:""}</Text>
  <Animated.View style={{alignItems:"center",justifyContent:"center",opacity,transform:[{scale}]}}>
   <View pointerEvents="none" style={{position:"absolute",width:180,height:180,borderRadius:90,borderWidth:1,borderColor:theme.primary,opacity:.35}}/>
   <View pointerEvents="none" style={{position:"absolute",width:154,height:154,borderRadius:77,borderWidth:1,borderColor:theme.secondary,opacity:.35}}/>
   <Medal id={a.id} size={170}/>
  </Animated.View>
  <Text style={{color:theme.text,fontFamily:titleFont,fontSize:24,fontWeight:"700",textAlign:"center"}}>{a.title}</Text>
  <Text style={{color:theme.muted,fontSize:13,lineHeight:20,textAlign:"center"}}>{a.detail}</Text>
  {index+1<achievements.length&&<Pressable accessibilityRole="button" onPress={()=>setIndex(i=>i+1)} style={[styles.revealButton,{backgroundColor:theme.panelAlt,borderColor:theme.border}]}><Text style={{color:theme.text,fontWeight:"700"}}>Следующая медаль →</Text></Pressable>}
  <Pressable accessibilityRole="button" onPress={onCollection} style={[styles.revealButton,{backgroundColor:theme.primary,borderColor:theme.primary}]}><Text style={{color:theme.onPrimary,fontWeight:"800"}}>В коллекцию →</Text></Pressable>
 </View>
}
const styles=StyleSheet.create({
 modalRoot:{flex:1,paddingHorizontal:18,paddingVertical:24,justifyContent:"center",alignItems:"center"},
 panel:{borderRadius:18,borderWidth:1,padding:15,gap:8},
 progress:{height:8,borderRadius:6,overflow:"hidden"},
 row:{flexDirection:"row",alignItems:"stretch",gap:7},
 card:{flex:1,minWidth:0,borderRadius:15,borderWidth:1,alignItems:"center",justifyContent:"flex-start",paddingHorizontal:4,paddingVertical:9,gap:5},
 lock:{position:"absolute",right:7,top:8,zIndex:1},
 title:{textAlign:"center",fontWeight:"700",minHeight:30,textAlignVertical:"center"},
 revealButton:{width:"100%",borderWidth:1,borderRadius:14,minHeight:44,alignItems:"center",justifyContent:"center",padding:10}
});
