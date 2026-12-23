import React,{useEffect,useRef,useState} from "react";
import {
 AccessibilityInfo,Alert,AppState,BackHandler,FlatList,KeyboardAvoidingView,Platform,Pressable,
 ScrollView,StyleSheet,Switch,Text,TextInput,View,useWindowDimensions
} from "react-native";
import {SafeAreaProvider,SafeAreaView} from "react-native-safe-area-context";
import {StatusBar} from "expo-status-bar";
import * as Haptics from "expo-haptics";
import {activateKeepAwakeAsync,deactivateKeepAwake} from "expo-keep-awake";
import {BOUNDS,DEFAULT_SETTINGS,normalizeSettings,PACES,parseInteger,THEMES,type Settings,type Theme,type ThemeId} from "./src/settings";
import {breathMotionReduced,checkpointRecord,clockText,durationFor,endHold,nextRound,pauseSession,phaseElapsed,PHASE_LABELS,resumeSession,ROUND_REST_MS,registerSeriesTap,skipBreathingSeries,skippedSeriesCount,startSession,stopSession,tick,toRecord,type Session,type SessionRecord,type PhaseLog} from "./src/session";
import {getStore} from "./src/storage";
import {createFinalHistoryBuffer} from "./src/history";
import {createSettingsRetryBuffer} from "./src/settingsRetry";
import {previousSession,comparing} from "./src/comparison";
import {BreathVisual,Galaxy,HeroButton,ThemeSwatch} from "./src/Visuals";
import {achievementProgress,newlyUnlocked,type Achievement} from "./src/achievements";
import {AchievementGrid,AchievementReveal} from "./src/AchievementViews";

type Screen="home"|"setup"|"session"|"summary"|"history"|"detail"|"achievements";
const paceItems=Object.entries(PACES).map(([id,p])=>({id:id as Settings["pace"],label:p.label}));
const themeKeys:ThemeId[]=["orbit","nebula","constellation"];
const clock=()=>performance.now();
const timeText=(ms:number)=>ms>=60000?clockText(ms):((Math.round(ms/100)/10).toLocaleString("ru-RU")+" с");
const formatDate=(date:string)=>new Date(date).toLocaleString("ru-RU",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});
const safety="Занимайся только сидя или лёжа в безопасном месте. Не в воде, рядом с ней, за рулём или стоя. Не форсируй дыхание и задержку. При головокружении или дискомфорте сразу остановись.";
const outcomeLabels:Record<PhaseLog["outcome"],string>={completed:"Готово",endedEarly:"Завершено вручную",interrupted:"Прервано",stopped:"Остановлено",skipped:"Этап пропущен"};
const StableGalaxy=React.memo(Galaxy);

function Button({title,onPress,theme,secondary=false,disabled=false}:{title:string;onPress:()=>void;theme:Theme;secondary?:boolean;disabled?:boolean}){
 return <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{disabled}} style={({pressed})=>[base.button,{backgroundColor:secondary?theme.panel:theme.primary,borderColor:secondary?theme.border:theme.primary,opacity:disabled ? .48 : pressed ? .78 : 1}]}>
  <Text style={{fontWeight:"700",fontSize:15,color:secondary?theme.text:theme.onPrimary,textAlign:"center"}}>{title}</Text>
 </Pressable>
}
function Card({theme,children,style}:{theme:Theme;children:React.ReactNode;style?:any}){
 return <View style={[base.card,{backgroundColor:theme.panel,borderColor:theme.border},style]}>{children}</View>
}
function Label({theme,children}:{theme:Theme;children:React.ReactNode}){
 return <Text style={[base.label,{color:theme.muted}]}>{children}</Text>
}
function Header({title,subtitle,theme,back}:{title:string;subtitle?:string;theme:Theme;back?:()=>void}){
 return <View style={base.header}>
  {back&&<Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Назад" style={[base.back,{backgroundColor:theme.panel,borderColor:theme.border}]}><Text style={{fontSize:26,lineHeight:28,color:theme.primary}}>‹</Text></Pressable>}
  <View style={{flex:1,minWidth:0}}><Text style={[base.heading,{color:theme.text}]}>{title}</Text>{subtitle&&<Text style={[base.subheading,{color:theme.muted}]}>{subtitle}</Text>}</View>
 </View>
}
function SwitchRow({label,value,onChange,theme}:{label:string;value:boolean;onChange:(v:boolean)=>void;theme:Theme}){
 return <View style={base.row}><Text style={[base.body,{color:theme.text,flex:1}]}>{label}</Text><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{false:theme.border,true:theme.primary}} thumbColor={value?theme.onPrimary:theme.muted}/></View>
}
function Picker({caption,selected,onChange,theme}:{caption:string;selected:ThemeId;onChange:(id:ThemeId)=>void;theme:Theme}){
 return <><Label theme={theme}>{caption}</Label><View style={base.choiceRow}>{themeKeys.map(id=><Pressable key={id} onPress={()=>onChange(id)} accessibilityRole="button" accessibilityLabel={caption+": "+THEMES[id].title} accessibilityState={{selected:selected===id}} style={[base.themeChoice,{backgroundColor:selected===id?theme.panelAlt:theme.panel,borderColor:selected===id?theme.primary:theme.border}]}>
  <ThemeSwatch variant={id} size={38}/><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.8} style={{color:selected===id?theme.primary:theme.text,fontWeight:"700",fontSize:12,marginTop:6}}>{THEMES[id].title}</Text>
 </Pressable>)}</View></>
}
function ChoiceRow<T extends string>({items,selected,onChange,theme}:{items:readonly {id:T;label:string}[];selected:T;onChange:(v:T)=>void;theme:Theme}){
 return <View style={base.choiceRow}>{items.map(({id,label})=><Pressable key={id} onPress={()=>onChange(id)} accessibilityRole="button" accessibilityState={{selected:selected===id}} style={[base.chip,{borderColor:selected===id?theme.primary:theme.border,backgroundColor:selected===id?theme.panelAlt:theme.panel}]}><Text style={{color:selected===id?theme.primary:theme.text,fontSize:13,fontWeight:"700",textAlign:"center"}}>{label}</Text></Pressable>)}</View>
}
function PacePicker({pace,onChange,theme}:{pace:Settings["pace"];onChange:(v:Settings["pace"])=>void;theme:Theme}){
 return <><Label theme={theme}>Темп дыхания и анимации</Label><ChoiceRow items={paceItems} selected={pace} onChange={onChange} theme={theme}/>
 <Text style={{color:theme.muted,fontSize:12}}>Вдох {String(PACES[pace].inhaleMs/1000).replace(".",",")} с · выдох {String(PACES[pace].exhaleMs/1000).replace(".",",")} с. Выбирай комфортный ритм.</Text></>
}
function NumberControl({label,value,onChange,min,max,theme,help}:{label:string;value:string;onChange:(s:string)=>void;min:number;max:number;theme:Theme;help?:string}){
 const step=(delta:number)=>{const n=parseInteger(value,min,max);onChange(String(Math.min(max,Math.max(min,(n??min)+delta))))};
 return <View style={{gap:7}}><Label theme={theme}>{label}</Label>
  <View style={[base.numberBox,{backgroundColor:theme.panel,borderColor:theme.border}]}>
   <Pressable accessibilityRole="button" accessibilityLabel={"Уменьшить "+label} onPress={()=>step(-1)} style={base.numberStep}><Text style={{fontSize:27,color:theme.primary}}>−</Text></Pressable>
   <TextInput value={value} onChangeText={onChange} accessibilityLabel={label} keyboardType="number-pad" inputMode="numeric" selectTextOnFocus maxLength={3} style={{flex:1,color:theme.text,fontSize:25,fontWeight:"800",textAlign:"center",paddingVertical:8}}/>
   <Pressable accessibilityRole="button" accessibilityLabel={"Увеличить "+label} onPress={()=>step(1)} style={base.numberStep}><Text style={{fontSize:27,color:theme.primary}}>+</Text></Pressable>
  </View><Text style={{fontSize:12,color:theme.muted}}>{help??"Допустимые значения: "+min+"–"+max}</Text></View>
}
function Setup({initial,onCancel,onStart,theme}:{initial:Settings;onCancel:()=>void;onStart:(s:Settings)=>void;theme:Theme}){
 const [draft,setDraft]=useState(initial);
 const [rounds,setRounds]=useState(String(initial.rounds??3)),[breaths,setBreaths]=useState(String(initial.breaths)),[duration,setDuration]=useState(String(initial.holdSeconds));
 const [unplanned,setUnplanned]=useState(initial.rounds===null),[consent,setConsent]=useState(false),[error,setError]=useState("");
 const patch=(p:Partial<Settings>)=>setDraft(d=>({...d,...p}));
 const start=()=>{
   const r=unplanned?null:parseInteger(rounds,...BOUNDS.rounds),n=parseInteger(breaths,...BOUNDS.breaths),h=parseInteger(duration,...BOUNDS.holdSeconds);
   if(!unplanned&&r===null){setError("Укажи целое число раундов от 1 до 99.");return;}
   if(n===null){setError("Укажи число вдохов от 1 до 40.");return;}
   if(draft.holdMode==="timed"&&h===null){setError("Укажи верхнюю границу задержки от 1 до 60 секунд.");return;}
   if(!consent){setError("Подтверди, что находишься в безопасном месте.");return;}
   setError("");onStart({...draft,rounds:r,breaths:n,holdSeconds:h??initial.holdSeconds});
 };
 return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==="ios"?"padding":undefined}>
  <ScrollView contentContainerStyle={base.page} keyboardShouldPersistTaps="handled">
   <Header title="Настройки дыхания" subtitle="Выбери комфортные параметры" theme={theme} back={onCancel}/>
   <PacePicker pace={draft.pace} onChange={pace=>patch({pace})} theme={theme}/>
   <Label theme={theme}>Раунды</Label><ChoiceRow items={[{id:"fixed",label:"Своё число"},{id:"open",label:"Без плана"}]} selected={unplanned?"open":"fixed"} onChange={id=>setUnplanned(id==="open")} theme={theme}/>
   {!unplanned&&<NumberControl label="Количество раундов" value={rounds} onChange={setRounds} min={1} max={99} theme={theme} help="Обычно достаточно нескольких раундов. Между заданными раундами 5 секунд отдыха."/>}
   {unplanned&&<Text style={{fontSize:12,color:theme.muted}}>После 5 секунд отдыха выбери продолжение или завершение вручную.</Text>}
   <NumberControl label="Вдохов перед задержкой" value={breaths} onChange={setBreaths} min={1} max={40} theme={theme} help="Можно указать своё число от 1 до 40; не дыши через силу."/>
   <Label theme={theme}>Задержка после выдоха</Label><ChoiceRow items={[{id:"manual",label:"До нажатия"},{id:"timed",label:"По времени"}]} selected={draft.holdMode} onChange={holdMode=>patch({holdMode})} theme={theme}/>
   {draft.holdMode==="timed"?<NumberControl label="Верхняя граница, секунды" value={duration} onChange={setDuration} min={1} max={60} theme={theme} help="Интервал 1–60 с — ограничение таймера, не безопасная цель. Остановись раньше при желании вдохнуть."/>:<Text style={{fontSize:12,color:theme.muted}}>Таймер считает прошедшее время. Заверши задержку сразу, когда появится естественное желание вдохнуть.</Text>}
   <Picker caption="Фигура дыхания" selected={draft.animation} onChange={animation=>patch({animation})} theme={theme}/>
   <Text style={{color:theme.muted,fontSize:12}}>Можно сочетать любую фигуру с выбранной цветовой темой.</Text>
   <Card theme={theme}><SwitchRow label="Виброотклик" value={draft.haptics} onChange={haptics=>patch({haptics})} theme={theme}/></Card>
   <Card theme={theme} style={{borderColor:"#997B43"}}><Text style={{color:"#F3C87A",fontWeight:"800",fontSize:15}}>Перед началом</Text><Text style={{color:theme.text,fontSize:13,lineHeight:20,marginVertical:8}}>{safety}</Text><Pressable accessibilityRole="checkbox" accessibilityState={{checked:consent}} accessibilityLabel="Я в безопасном месте, сижу или лежу" onPress={()=>setConsent(c=>!c)} style={base.row}><View style={[base.check,{borderColor:theme.primary,backgroundColor:consent?theme.primary:"transparent"}]}>{consent&&<Text style={{color:theme.onPrimary,fontWeight:"800"}}>✓</Text>}</View><Text style={{color:theme.text,flex:1,fontSize:13}}>Я в безопасном месте, сижу или лежу.</Text></Pressable></Card>
   {!!error&&<Text accessibilityRole="alert" style={{color:"#F3C87A",fontSize:13}}>{error}</Text>}
   <Button title="Начать упражнение  →" theme={theme} onPress={start}/>
  </ScrollView>
 </KeyboardAvoidingView>
}
function Home({settings,onSettings,onSetup,onHistory,onAchievements,history,theme,systemReduced}:{settings:Settings;onSettings:(s:Settings)=>void;onSetup:()=>void;onHistory:()=>void;onAchievements:()=>void;history:SessionRecord[];theme:Theme;systemReduced:boolean}){
 return <ScrollView contentContainerStyle={base.page}>
  <View style={base.row}><View style={{flex:1}}><Text style={{fontSize:25,color:theme.text,fontWeight:"900"}}>AsterBreath</Text><Text style={{color:theme.primary,fontSize:10,letterSpacing:1.6,fontWeight:"800"}}>КОСМИЧЕСКАЯ СЕССИЯ</Text></View><Pressable onPress={onHistory} accessibilityRole="button" accessibilityLabel="История сессий" style={[base.historyButton,{borderColor:theme.border,backgroundColor:theme.panel}]}><Text style={{color:theme.primary,fontSize:22}}>◷</Text></Pressable></View>
  <View style={{marginTop:7}}><Text style={{color:theme.text,fontSize:32,fontWeight:"900",letterSpacing:-.9}}>Найди свой ритм</Text><Text style={{color:theme.muted,fontSize:15,marginTop:5}}>Настрой дыхание и начни.</Text></View>
  <HeroButton theme={theme} variant={settings.animation} onPress={onSetup} reduced={systemReduced}/>
  <Picker caption="Цветовая тема" selected={settings.theme} onChange={v=>onSettings({...settings,theme:v})} theme={theme}/>
  <PacePicker pace={settings.pace} onChange={pace=>onSettings({...settings,pace})} theme={theme}/>
  <Card theme={theme}><SwitchRow label="Виброотклик" value={settings.haptics} onChange={haptics=>onSettings({...settings,haptics})} theme={theme}/></Card>
  {history.length>0&&<Card theme={theme}>
    <Text style={{color:theme.text,fontWeight:"800",fontSize:16}}>Последняя практика</Text>
    <Text style={{color:theme.muted,fontSize:12,marginTop:4}}>{formatDate(history[0].startedAt)} · {history[0].reason==="completed"?"завершена":"остановлена"}</Text>
    <Text style={{color:theme.primary,fontSize:15,fontWeight:"800",marginTop:8}}>{history[0].completedRounds} раунд(а) · {history[0].completedBreaths} вдохов · {timeText(history[0].elapsedMs)}</Text>
    {history[1]&&<Text style={{color:theme.muted,fontSize:12,marginTop:7,lineHeight:18}}>Предыдущая: {history[1].completedRounds} раунд(а) · {history[1].completedBreaths} вдохов · {timeText(history[1].elapsedMs)}</Text>}
   </Card>}
  <Pressable onPress={onAchievements} accessibilityRole="button" style={({pressed})=>[base.card,{backgroundColor:theme.panel,borderColor:theme.border,opacity:pressed?.8:1}]}><View style={base.row}><View style={{flex:1}}><Text style={{color:theme.text,fontSize:16,fontWeight:"800"}}>Достижения</Text><Text style={{color:theme.muted,fontSize:12,marginTop:3}}>Открыто {achievementProgress(history).filter(a=>a.unlocked).length} из 12</Text></View><Text style={{color:theme.primary,fontSize:22}}>✧ ›</Text></View></Pressable>
  <Pressable onPress={onHistory} accessibilityRole="button" style={({pressed})=>[base.card,{backgroundColor:theme.panel,borderColor:theme.border,opacity:pressed ? .8 : 1}]}><View style={base.row}><View style={{flex:1}}><Text style={{color:theme.text,fontSize:16,fontWeight:"800"}}>История дыхания</Text><Text style={{color:theme.muted,fontSize:12,marginTop:3}}>{history.length?history.length+" сохранённых сессий":"Твои сессии будут здесь"}</Text></View><Text style={{color:theme.primary,fontSize:20}}>›</Text></View></Pressable>
 </ScrollView>
}
function SessionScreen({session,now,theme,systemReduced,onPause,onResume,onStop,onHold,onNext,onSkip}:{session:Session;now:number;theme:Theme;systemReduced:boolean;onPause:()=>void;onResume:()=>void;onStop:()=>void;onHold:()=>void;onNext:()=>void;onSkip:()=>void}){
 const elapsed=phaseElapsed(session,now),target=durationFor(session),timed=target!==null;
 // A user may deliberately enable the task-essential cue for this practice only.
 const [allowBreathMotion,setAllowBreathMotion]=useState(false);
 const reduced=breathMotionReduced(systemReduced,allowBreathMotion);
 const paused=session.phase==="paused",rest=session.phase==="roundRest",hold=session.phase==="retention"||session.phase==="recoveryHold";
 const restReady=rest&&session.config.rounds===null&&elapsed>=ROUND_REST_MS;
 const breathPhase=session.phase==="inhale"||session.phase==="exhale";
 const canSkip=breathPhase&&!session.skipAfterExhale;
 const tapRef=useRef<number|null>(null);
 useEffect(()=>{tapRef.current=null},[session.id,session.round,session.attempt,canSkip]);
 const skipTap=()=>{
  if(!canSkip)return;
  const result=registerSeriesTap(tapRef.current,clock());
  tapRef.current=result.lastTap;
  if(result.skip)onSkip();
 };

 const totalRounds=session.config.rounds===null?" · без плана":" из "+session.config.rounds;
 const {height,width}=useWindowDimensions();const diameter=Math.max(152,Math.min(280,height-410,width-60));
 const phase=PHASE_LABELS[session.phase];
 const stage=breathPhase?"Дыхательная серия":session.phase==="retention"?"Задержка":session.phase==="recoveryInhale"||session.phase==="recoveryHold"||session.phase==="recoveryExhale"?"Восстановление":rest?"Раунд завершён":"Пауза";
 const progress=timed?Math.min(1,Math.max(0,elapsed/target!)):0;
 return <View style={{flex:1}}><ScrollView style={{flex:1}} contentContainerStyle={[base.page,{paddingBottom:12}]} keyboardShouldPersistTaps="handled">
   <Header title="Дыхательное упражнение" subtitle={"Раунд "+session.round+totalRounds+" · "+stage} theme={theme}/>
   <View style={[base.row,{justifyContent:"space-between"}]}><Text style={{color:theme.muted,fontSize:13}}>Время сессии: {clockText(now-session.startedMs)}</Text><Text style={{color:theme.muted,fontSize:13}}>{breathPhase?"Вдохи "+session.breath+" / "+session.config.breaths:"Раунд "+session.round}</Text></View>
   <View accessible accessibilityLabel={phase} style={{alignItems:"center",marginTop:4}}>
    <Text style={{color:theme.text,fontSize:37,fontWeight:"900",fontVariant:["tabular-nums"]}}>{paused?"Пауза":restReady?"Готово":clockText(timed?Math.max(0,target!-elapsed):elapsed,timed)}</Text>
    <Text style={{color:theme.muted,fontSize:12}}>{restReady?"Можно продолжить":rest?"До следующего раунда":timed?"Осталось в фазе":paused?"Сессия на паузе":"Прошло в фазе"}</Text>
   </View>
   {canSkip?<Pressable onPress={skipTap} accessibilityRole="button" accessibilityLabel="Анимация дыхания. Двойное касание — перейти к задержке" accessibilityActions={[{name:"skipSeries",label:"Пропустить серию"}]} onAccessibilityAction={event=>{if(event.nativeEvent.actionName==="skipSeries")onSkip()}}>
     <BreathVisual session={session} theme={theme} reduced={reduced} diameter={diameter}/>
   </Pressable>:<BreathVisual session={session} theme={theme} reduced={reduced} diameter={diameter}/>}
   {systemReduced&&<View style={{gap:6}}><SwitchRow label="Анимация фигуры в этой практике" value={allowBreathMotion} onChange={setAllowBreathMotion} theme={theme}/><Text style={{color:theme.muted,fontSize:12,lineHeight:17}}>В системе включено уменьшение движения. По умолчанию фигура неподвижна; таймер, подпись фазы и прогресс работают. Включай движение только если тебе комфортно.</Text></View>}
   {canSkip&&<Text style={{color:theme.muted,textAlign:"center",fontSize:12}}>Двойное касание анимации — перейти к задержке</Text>}{session.skipAfterExhale&&breathPhase&&<Text style={{color:theme.primary,textAlign:"center",fontSize:12}}>Последний спокойный выдох перед задержкой</Text>}
   <View style={{alignItems:"center",gap:6}}><Text style={{color:session.phase==="exhale"||session.phase==="recoveryExhale"?theme.secondary:theme.primary,fontSize:27,fontWeight:"900",textAlign:"center"}}>{phase}</Text><Text style={{color:theme.muted,textAlign:"center",fontSize:13,lineHeight:19}}>
   {paused?(session.pauseFrom==="inhale"||session.pauseFrom==="exhale"?"Вернись к обычному дыханию. Продолжение начнёт текущий цикл заново, сохранив счётчик.":session.pauseFrom==="roundRest"?"Вернись к обычному дыханию. После продолжения останешься на отдыхе.":"Вернись к обычному дыханию. Продолжение начнёт раунд заново."):rest?(session.config.rounds===null?(restReady?"Отдых завершён. Продолжай, только если комфортно.":"Пять секунд обычного дыхания. Затем сможешь начать следующий раунд."):"Следующий раунд начнётся автоматически через 5 секунд. Дыши обычно; остановись или поставь паузу, если нужно больше времени."):hold?(session.phase==="recoveryHold"?"Заверши восстановительную задержку, если некомфортно. Затем будет выдох и отдых.":"При естественном желании вдохнуть заверши задержку. Затем начнётся восстановление в этом же раунде."):session.phase==="recoveryInhale"?"Спокойно вдохни перед восстановительной задержкой.":session.phase==="recoveryExhale"?"Спокойно выдохни. Затем отдохни перед новым раундом.":"Следуй комфортному ритму, без усилия."}</Text></View>
   {timed&&<View style={[base.progress,{backgroundColor:theme.border}]}><View style={{width:`${progress*100}%` as `${number}%`,height:6,backgroundColor:theme.primary,borderRadius:6}}/></View>}
 </ScrollView>
 <View style={{backgroundColor:theme.bg,borderTopWidth:1,borderColor:theme.border,paddingHorizontal:20,paddingVertical:10,gap:8}}>
   {hold&&<Button title={session.phase==="retention"?"Завершить задержку → восстановительный вдох":"Завершить восстановительную задержку → выдох"} theme={theme} onPress={onHold}/>}
   {paused&&<Button title="Продолжить" secondary theme={theme} onPress={onResume}/>}
   {restReady&&<Button title="Следующий раунд" secondary theme={theme} onPress={onNext}/>}
   <View style={base.row}>
    {!paused&&!hold&&<View style={{flex:1}}><Button title="Пауза" secondary theme={theme} onPress={onPause}/></View>}
    <View style={{flex:1}}><Button title="Завершить сессию" theme={theme} secondary={hold} onPress={onStop}/></View>
   </View>
   <Text style={{fontSize:11,color:theme.muted,textAlign:"center"}}>Остановка доступна в любой момент.</Text>
 </View></View>;
}
function SessionStats({record,theme}:{record:SessionRecord;theme:Theme}){
 const stat=(label:string,value:string)=><View key={label} style={[base.stat,{backgroundColor:theme.panel,borderColor:theme.border}]}><Text style={{color:theme.muted,fontSize:12}}>{label}</Text><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.65} style={{color:theme.primary,fontSize:23,fontWeight:"800",fontVariant:["tabular-nums"]}}>{value}</Text></View>;
 const skipped=skippedSeriesCount(record);
 return <View style={base.statsGrid}>
   <View style={base.statsRow}>{stat("Раунды",String(record.completedRounds))}{stat("Вдохи",String(record.completedBreaths))}</View>
   <View style={base.statsRow}>{stat("Вся сессия",timeText(record.elapsedMs))}{stat("Активное время",timeText(record.activeMs))}</View>
   {skipped>0&&<View style={base.statsRow}>{stat("Серий сокращено",String(skipped))}</View>}
 </View>
}
function Comparison({record,previous,theme}:{record:SessionRecord;previous:SessionRecord|null;theme:Theme}){
 const c=comparing(record,previous);
 return <Card theme={theme}><Text style={{color:theme.text,fontSize:16,fontWeight:"800"}}>Сравнение с предыдущей</Text>
 {!c?<Text style={{color:theme.muted,fontSize:13,marginTop:8}}>Пока нет предыдущей сессии для сравнения.</Text>:<>
  <Text style={{color:theme.muted,fontSize:12,marginTop:5}}>Предыдущая: {formatDate(c.previousDate)}</Text>
  <View style={[base.row,{marginTop:12}]}><Text style={{color:theme.muted,flex:1,fontSize:11}}>Показатель</Text><Text style={{color:theme.muted,width:78,textAlign:"right",fontSize:11}}>Прошлая</Text><Text style={{color:theme.primary,width:76,textAlign:"right",fontSize:11}}>Текущая</Text></View>
  {[["Раунды",String(c.rounds.previous),String(c.rounds.current)],["Вдохи",String(c.breaths.previous),String(c.breaths.current)],["Длительность",timeText(c.elapsed.previous),timeText(c.elapsed.current)]].map(([label,prior,current])=><View key={label} style={[base.row,{borderTopWidth:1,borderColor:theme.border,marginTop:7,paddingTop:7}]}><Text style={{color:theme.text,flex:1,fontSize:13}}>{label}</Text><Text style={{color:theme.muted,width:78,textAlign:"right",fontVariant:["tabular-nums"]}}>{prior}</Text><Text style={{color:theme.primary,width:76,textAlign:"right",fontWeight:"800",fontVariant:["tabular-nums"]}}>{current}</Text></View>)}
  <Text style={{color:theme.muted,fontSize:11,lineHeight:17,marginTop:9}}>Сравнение отражает только выполненные действия, не является оценкой здоровья или целью для увеличения задержек.</Text>
 </>}
 </Card>
}
function Summary({record,previous,theme,saveError,onRetry,onHome,onDetail,awards,reduced,onAchievements}:{record:SessionRecord;previous:SessionRecord|null;theme:Theme;saveError:string;onRetry:()=>void;onHome:()=>void;onDetail:()=>void;awards:Achievement[];reduced:boolean;onAchievements:()=>void}){
 return <ScrollView contentContainerStyle={base.page}><Header title={record.reason==="completed"?"Сессия завершена":"Сессия остановлена"} subtitle={formatDate(record.startedAt)} theme={theme}/>
  {awards.length>0&&<AchievementReveal key={record.id} achievements={awards} theme={theme} reduced={reduced} onCollection={onAchievements}/>}
  <SessionStats record={record} theme={theme}/>
  <Comparison record={record} previous={previous} theme={theme}/>
  <Card theme={theme}><Text style={{color:theme.text,fontSize:16,fontWeight:"800"}}>Реальные тайминги</Text><Text style={{color:theme.muted,fontSize:13,lineHeight:20,marginTop:6}}>Сохранены проведённые фазы и досрочные окончания. Это журнал самонаблюдения, а не соревнование по задержке дыхания.</Text></Card>
  {!!saveError&&<><Text accessibilityRole="alert" style={{color:"#F3C87A"}}>Не удалось сохранить историю: {saveError}</Text><Button title="Повторить сохранение" secondary theme={theme} onPress={onRetry}/></>}
  <Button title="Посмотреть все этапы" secondary theme={theme} onPress={onDetail}/>
  <Button title="На главную" theme={theme} onPress={onHome}/>
 </ScrollView>
}
function History({history,theme,back,open}:{history:SessionRecord[];theme:Theme;back:()=>void;open:(r:SessionRecord)=>void}){
 return <FlatList data={history} keyExtractor={r=>r.id} contentContainerStyle={base.page}
 ListHeaderComponent={<Header title="История" subtitle="Только твои сохранённые сессии" theme={theme} back={back}/>}
 ListEmptyComponent={<Card theme={theme}><Text style={{color:theme.muted}}>Сессий пока нет. Первая запись появится после практики.</Text></Card>}
 renderItem={({item})=><Pressable accessibilityRole="button" onPress={()=>open(item)}><Card theme={theme}><View style={base.row}><View style={{flex:1}}><Text style={{color:theme.text,fontWeight:"800",fontSize:16}}>{formatDate(item.startedAt)}</Text><Text style={{color:theme.muted,fontSize:13,marginTop:5}}>{item.completedRounds} раунд(а){skippedSeriesCount(item)>0?" · серий сокращено "+skippedSeriesCount(item):""} · {timeText(item.elapsedMs)} · {item.reason==="completed"?"Завершено":"Остановлено"}</Text></View><Text style={{color:theme.primary,fontSize:20}}>›</Text></View></Card></Pressable>}/>
}
function Detail({record,previous,theme,back}:{record:SessionRecord;previous:SessionRecord|null;theme:Theme;back:()=>void}){
 return <FlatList data={record.logs} keyExtractor={(_,i)=>String(i)} contentContainerStyle={base.page}
 ListHeaderComponent={<View style={base.detailHeader}><Header title="Тайминги сессии" subtitle={formatDate(record.startedAt)} theme={theme} back={back}/><SessionStats record={record} theme={theme}/><Comparison record={record} previous={previous} theme={theme}/><Label theme={theme}>Все записанные фазы</Label></View>}
 ListEmptyComponent={<Text style={{color:theme.muted}}>Нет записанных фаз.</Text>}
 renderItem={({item,index})=><Card theme={theme} style={{padding:12,borderRadius:15}}><View style={base.row}><View style={{flex:1}}><Text style={{fontSize:14,color:theme.text,fontWeight:"700"}}>{index+1}. {PHASE_LABELS[item.phase]}</Text><Text style={{color:theme.muted,fontSize:11,marginTop:3}}>Раунд {item.round}{item.attempt>1?" · попытка "+item.attempt:""}{item.breath?" · цикл "+item.breath:""} · {outcomeLabels[item.outcome]}{item.seriesSkipped?" · серия сокращена":""}</Text></View><Text style={{color:theme.primary,fontWeight:"800",fontSize:16}}>{timeText(item.elapsedMs)}</Text></View></Card>}/>
}
export default function App(){
 return <SafeAreaProvider><BreathFlow/></SafeAreaProvider>;
}
function BreathFlow(){
 const [settings,setSettings]=useState(DEFAULT_SETTINGS),[ready,setReady]=useState(false),[history,setHistory]=useState<SessionRecord[]>([]);
 const [screen,setScreen]=useState<Screen>("home"),[session,setSession]=useState<Session|null>(null),[now,setNow]=useState(clock());
 const [record,setRecord]=useState<SessionRecord|null>(null),[detail,setDetail]=useState<SessionRecord|null>(null),[detailBack,setDetailBack]=useState<"history"|"summary">("history");
 const [awards,setAwards]=useState<Achievement[]>([]),[achievementBack,setAchievementBack]=useState<"home"|"summary">("home");
 const historyRef=useRef<SessionRecord[]>([]);
 const historyBuffer=useRef(createFinalHistoryBuffer()).current;
 const settingsBuffer=useRef(createSettingsRetryBuffer()).current;
 const replaceHistory=(logs:SessionRecord[])=>{const merged=historyBuffer.merge(logs);historyRef.current=merged;setHistory(merged)};
 const [storageError,setStorageError]=useState(""),[saveError,setSaveError]=useState(""),[systemReduced,setSystemReduced]=useState(false);
 const ref=useRef<Session|null>(null),foreground=useRef(AppState.currentState!=="background"&&AppState.currentState!=="inactive");
 const theme=THEMES[screen==="session"&&session?session.config.theme:settings.theme];
 const size=useWindowDimensions();
 const load=()=>getStore().then(async store=>{
  const revision=settingsBuffer.revision(),pending=settingsBuffer.pending();
  // Retry the latest failed preference write before reading storage.
  if(pending){await store.saveSettings(pending);settingsBuffer.saved(pending);}
  const [prefs,logs]=await Promise.all([store.loadSettings(),store.loadHistory()]);
  if(settingsBuffer.canApplyLoaded(revision))setSettings(prefs);
  replaceHistory(logs);if(!settingsBuffer.pending())setStorageError("");
 }).catch(e=>setStorageError(String(e))).finally(()=>setReady(true));
 useEffect(()=>{
  load();let active=true,changed=false;
  const sub=AccessibilityInfo.addEventListener("reduceMotionChanged",value=>{changed=true;setSystemReduced(value)});
  AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active&&!changed)setSystemReduced(value)}).catch(()=>{});
  return()=>{active=false;sub.remove()};
 },[]);
 const saveSettings=(next:Settings)=>{
  const value=normalizeSettings(next);settingsBuffer.stage(value);setSettings(value);
  getStore().then(s=>s.saveSettings(value)).then(()=>{if(settingsBuffer.saved(value))setStorageError("");})
   .catch(e=>{if(settingsBuffer.pending()===value)setStorageError(String(e));});
 };
 const refreshHistory=()=>getStore().then(s=>s.loadHistory()).then(replaceHistory).catch(e=>setStorageError(String(e)));
 const persist=(r:SessionRecord,final:boolean)=>{getStore().then(s=>s.saveSession(r)).then(()=>{
  if(final){historyBuffer.saved(r);if(!historyBuffer.hasPending())setSaveError("");refreshHistory();}
 }).catch(e=>{if(final&&historyBuffer.hasPending(r.id))setSaveError(String(e));});};
 const retryPending=()=>{for(const r of historyBuffer.unsaved())persist(r,true)};
 // A snapshot of real completed phases is persisted on each transition.
 // If the app is killed before final completion, no unobserved elapsed hold is invented.
 const apply=(next:Session,at:number)=>{
  const previous=ref.current;if(next===previous)return;
  ref.current=next;setSession(next);setNow(at);
  if(next.config.haptics&&foreground.current&&previous?.phase!==next.phase&&next.phase!=="paused")Haptics.selectionAsync().catch(()=>{});
  if(next.phase==="complete"){const r=toRecord(next);setRecord(r);const prior=historyRef.current;historyBuffer.stage(r);const updated=historyBuffer.merge(prior);setAwards(newlyUnlocked(prior,updated));historyRef.current=updated;setScreen("summary");setHistory(updated);persist(r,true);}
  else persist(checkpointRecord(next,at),false);
 };
 const begin=(cfg:Settings)=>{
   if(!foreground.current)return;
   saveSettings(cfg);setAwards([]);const at=clock();const id=Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10);
   setScreen("session");apply(startSession(cfg,at,id,new Date().toISOString()),at);
 };
 const transition=(f:(s:Session,t:number)=>Session)=>{const s=ref.current;if(!s)return;const at=clock();apply(f(s,at),at)};
 useEffect(()=>{
   if(screen!=="session")return;
   activateKeepAwakeAsync("breathflow-session").catch(()=>{});
   const timer=setInterval(()=>{const s=ref.current;if(!s||s.phase==="complete"||!foreground.current)return;const at=clock();const next=tick(s,at);if(next!==s)apply(next,at);else setNow(at)},75);
   return()=>{clearInterval(timer);deactivateKeepAwake("breathflow-session").catch(()=>{})};
 },[screen]);
 useEffect(()=>{
   const sub=AppState.addEventListener("change",state=>{
    foreground.current=state==="active";
    const s=ref.current;
    if(state!=="active"&&s&&s.phase!=="paused"&&s.phase!=="complete"){
     const at=clock();apply(pauseSession(s,at,"background"),at);
    }
   });
   return()=>sub.remove()
 },[]);
 useEffect(()=>{
   const subscription=BackHandler.addEventListener("hardwareBackPress",()=>{
     if(screen==="session"){
      const s=ref.current;if(s&&s.phase!=="paused"&&s.phase!=="complete")transition((value,t)=>pauseSession(value,t,"user"));
      Alert.alert("Завершить сессию?","Можно оставить её на паузе или спокойно закончить.",[{text:"Остаться",style:"cancel"},{text:"Завершить",onPress:()=>transition(stopSession)}]);return true;
     }
     if(screen==="detail"){setScreen(detailBack);return true;}
     if(screen==="achievements"){setScreen(achievementBack);return true;}
     if(screen!=="home"){setScreen("home");return true;}
     return false;
   });return()=>subscription.remove();
 },[screen,detailBack,achievementBack]);
 const openHistory=()=>{refreshHistory();setScreen("history");};
 const openDetail=(r:SessionRecord,from:"history"|"summary")=>{setDetail(r);setDetailBack(from);setScreen("detail")};
 return <View style={{flex:1,backgroundColor:theme.bg}}><StableGalaxy theme={theme}/><StatusBar style="light"/>
 <SafeAreaView style={{flex:1,alignItems:"center"}} edges={["top","bottom","left","right"]}>
   <View style={{flex:1,width:"100%",maxWidth:Math.min(640,size.width)}}>
    {!ready?<View style={{flex:1,justifyContent:"center",alignItems:"center"}}><Text style={{color:theme.text,fontSize:24,fontWeight:"800"}}>AsterBreath</Text><Text style={{color:theme.muted,marginTop:8}}>Загрузка...</Text></View>:<>
      {!!storageError&&screen!=="session"&&<Pressable onPress={load} accessibilityRole="button" style={{padding:10,backgroundColor:theme.panel,marginHorizontal:18,borderRadius:12}}><Text style={{color:"#F3C87A",fontSize:12}}>Локальное хранилище недоступно. Нажми для повтора.</Text></Pressable>}
      {!!saveError&&historyBuffer.hasPending()&&screen!=="summary"&&screen!=="session"&&<View style={{padding:10,backgroundColor:theme.panel,marginHorizontal:18,borderRadius:12,gap:6}}><Text accessibilityRole="alert" style={{color:"#F3C87A",fontSize:12}}>Есть несохранённые сессии. Повтори сохранение перед закрытием приложения.</Text><Button title="Повторить сохранение" theme={theme} secondary onPress={retryPending}/></View>}
      {screen==="home"&&<Home settings={settings} onSettings={saveSettings} onSetup={()=>setScreen("setup")} onHistory={openHistory} onAchievements={()=>{setAchievementBack("home");setScreen("achievements")}} history={history} theme={theme} systemReduced={systemReduced}/>}
      {screen==="setup"&&<Setup initial={settings} theme={theme} onCancel={()=>setScreen("home")} onStart={begin}/>}
      {screen==="session"&&session&&<SessionScreen session={session} now={now} theme={theme} systemReduced={systemReduced} onPause={()=>transition(pauseSession)} onResume={()=>{if(foreground.current)transition(resumeSession)}} onStop={()=>transition(stopSession)} onHold={()=>transition(endHold)} onNext={()=>transition(nextRound)} onSkip={()=>{if(foreground.current)transition(skipBreathingSeries)}}/>}
      {screen==="summary"&&record&&<Summary record={record} previous={previousSession(history,record)} theme={theme} saveError={saveError} onRetry={retryPending} onHome={()=>setScreen("home")} onDetail={()=>openDetail(record,"summary")} awards={awards} reduced={systemReduced} onAchievements={()=>{setAchievementBack("summary");setScreen("achievements");setAwards([])}}/>}
      {screen==="achievements"&&<ScrollView contentContainerStyle={base.page}><Header title="Достижения" subtitle="Твоя космическая коллекция" theme={theme} back={()=>setScreen(achievementBack)}/><AchievementGrid achievements={achievementProgress(history)} theme={theme} reduced={systemReduced}/></ScrollView>}
      {screen==="history"&&<History history={history} theme={theme} back={()=>setScreen("home")} open={r=>openDetail(r,"history")}/>}
      {screen==="detail"&&detail&&<Detail record={detail} previous={previousSession(history,detail)} theme={theme} back={()=>setScreen(detailBack)}/>}
    </>}
   </View>
 </SafeAreaView></View>
}
const base=StyleSheet.create({
 page:{paddingHorizontal:20,paddingVertical:18,gap:12,paddingBottom:30},
 row:{flexDirection:"row",alignItems:"center",gap:10},
 header:{flexDirection:"row",gap:12,alignItems:"center",marginBottom:8},
 heading:{fontSize:23,fontWeight:"900",letterSpacing:-.6},
 subheading:{fontSize:13,marginTop:4,lineHeight:19},
 back:{width:42,height:42,borderRadius:15,borderWidth:1,alignItems:"center",justifyContent:"center"},
 button:{minHeight:53,paddingHorizontal:15,paddingVertical:13,alignItems:"center",justifyContent:"center",borderRadius:17,borderWidth:1},
 card:{borderRadius:18,borderWidth:1,padding:15},
 label:{fontSize:11,letterSpacing:.7,fontWeight:"800",textTransform:"uppercase",marginTop:4},
 body:{fontSize:15,fontWeight:"600"},
 choiceRow:{flexDirection:"row",gap:8},
 chip:{flex:1,minHeight:46,borderRadius:13,borderWidth:1,justifyContent:"center",alignItems:"center",paddingHorizontal:4,paddingVertical:8},
 themeChoice:{flex:1,minWidth:0,borderRadius:14,borderWidth:1,alignItems:"center",padding:9},
 numberBox:{borderRadius:15,borderWidth:1,flexDirection:"row",alignItems:"center",minHeight:61},
 numberStep:{width:58,height:55,alignItems:"center",justifyContent:"center"},
 historyButton:{height:43,width:43,borderRadius:15,justifyContent:"center",alignItems:"center",borderWidth:1},
 check:{width:24,height:24,borderWidth:1,borderRadius:7,justifyContent:"center",alignItems:"center"},
 progress:{height:6,borderRadius:7,overflow:"hidden"},
 statsGrid:{width:"100%",gap:9},
 statsRow:{flexDirection:"row",alignItems:"stretch",gap:9},
 stat:{flex:1,minWidth:0,padding:14,borderWidth:1,borderRadius:18,gap:6},
 detailHeader:{width:"100%",gap:12,marginBottom:12}
});
