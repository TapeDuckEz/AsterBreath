import type {SessionRecord} from "./session.ts";

const DEFINITIONS=[
 {id:"first",title:"Первая звезда",description:"1 практика",detail:"Провести первую дыхательную практику.",goal:1},
 {id:"three",title:"Три звезды",description:"3 практики",detail:"Записать три практики, в своём темпе.",goal:3},
 {id:"days5",title:"Пять дней",description:"5 разных дней",detail:"Практики в пять разных календарных дней.",goal:5},
 {id:"days10",title:"Десять дней",description:"10 разных дней",detail:"Практики в десять разных календарных дней.",goal:10},
 {id:"rhythm",title:"Свой ритм",description:"2 темпа",detail:"Попробовать два комфортных темпа дыхания.",goal:2},
 {id:"journal",title:"Дневник",description:"2 записи",detail:"Сохранить две записи в журнале дыхания.",goal:2},
 {id:"return",title:"Возвращение",description:"После перерыва",detail:"Вернуться к практике после перерыва хотя бы в один день.",goal:1},
 {id:"explore",title:"Исследователь",description:"2 фигуры",detail:"Попробовать две разные дыхательные фигуры.",goal:2},
 {id:"orbit",title:"Орбита",description:"Тема Орбита",detail:"Провести практику в цветовой теме «Орбита».",goal:1},
 {id:"nebula",title:"Туманность",description:"Тема Туманность",detail:"Провести практику в цветовой теме «Туманность».",goal:1},
 {id:"constellation",title:"Созвездие",description:"Тема Созвездие",detail:"Провести практику в цветовой теме «Созвездие».",goal:1},
 {id:"allThemes",title:"Вся галактика",description:"3 темы",detail:"Попробовать все три цветовые темы.",goal:3},
] as const;
export type AchievementId=typeof DEFINITIONS[number]["id"];
export type Achievement=typeof DEFINITIONS[number]&{progress:number;unlocked:boolean};
// Count calendar dates in the user's local time zone, not UTC midnight.
// Converting the local Y/M/D to a UTC ordinal also avoids DST-length days.
const day=(date:string)=>{
 const local=new Date(date);
 return Math.floor(Date.UTC(local.getFullYear(),local.getMonth(),local.getDate())/86400000);
};
export function achievementProgress(history:readonly SessionRecord[]):Achievement[]{
 // Derive from unique saved records, including safely stopped practices with real completed breathing.
 const records=[...new Map(history.map(r=>[r.id,r])).values()];
 const practices=records.filter(r=>r.completedBreaths>0||r.completedRounds>0);
 const days=[...new Set(practices.map(r=>day(r.startedAt)).filter(Number.isFinite))].sort((a,b)=>a-b);
 const themes=new Set(practices.map(r=>r.config.theme));
 const animations=new Set(practices.map(r=>r.config.animation));
 const tempos=new Set(practices.map(r=>r.config.pace));
 const values:Record<AchievementId,number>={
  first:practices.length,three:practices.length,days5:days.length,days10:days.length,
  rhythm:tempos.size,journal:records.filter(r=>r.logs.length>0).length,
  return:days.some((d,i)=>i>0&&d-days[i-1]>=2)?1:0,explore:animations.size,
  orbit:themes.has("orbit")?1:0,nebula:themes.has("nebula")?1:0,constellation:themes.has("constellation")?1:0,allThemes:themes.size
 };
 return DEFINITIONS.map(x=>({...x,progress:Math.min(x.goal,values[x.id]),unlocked:values[x.id]>=x.goal}));
}
export function newlyUnlocked(before:readonly SessionRecord[],after:readonly SessionRecord[]):Achievement[]{
 const known=new Set(achievementProgress(before).filter(a=>a.unlocked).map(a=>a.id));
 return achievementProgress(after).filter(a=>a.unlocked&&!known.has(a.id));
}
