import { chinaDay, weekStart, readingDuration } from './core';
import { WeeklySummary, WeeklyLetter, WeeklyView } from './week-types';
import { identity, request } from './store';
const DAY: number = 86400000;
export function previousWeek(now: number): string { return chinaDay(Date.parse(weekStart(now) + 'T00:00:00+08:00') - 7 * DAY); }
export function weeklyDates(start: string): string[] { const time: number = Date.parse(start + 'T00:00:00+08:00');return Array.from({length:7},(_,index)=>chinaDay(time+index*DAY)); }
export function weeklyLabel(start: string): string { const dates=weeklyDates(start);const label=(date:string):string=>Number(date.slice(5,7))+' 月 '+Number(date.slice(8))+' 日';return label(dates[0])+' — '+label(dates[6]); }
export function weeklyView(letter: WeeklyLetter): WeeklyView { return {week:letter.week,year:letter.week.slice(0,4),dateLabel:weeklyLabel(letter.week),duration:readingDuration(letter.seconds),daysCount:letter.days.length,notes:letter.notes,calendar:weeklyDates(letter.week).map((date,index)=>({date,label:'一二三四五六日'[index],read:letter.days.some(day=>day.date===date&&day.seconds>0)}))}; }
function storageKey(): string { const profile=identity();if(!profile)throw new Error('请先同步阅读账号');return 'reader_weekly_'+profile.id; }
export function cachedWeeklyLetters(): WeeklySummary[] { if(!identity())return [];return wx.getStorageSync(storageKey())||[]; }
export function wasWeekPrompted(week: string): boolean { const weeks:string[]=wx.getStorageSync(storageKey()+'_prompted')||[];return weeks.includes(week); }
export function markWeekPrompted(week: string): void { const key=storageKey()+'_prompted';const weeks:string[]=wx.getStorageSync(key)||[];if(!weeks.includes(week))wx.setStorageSync(key,[...weeks,week]); }
function validateWeek(summary: WeeklySummary): void {
 if(!summary||typeof summary.week!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(summary.week)||!Number.isFinite(Date.parse(summary.week+'T00:00:00+08:00'))||weekStart(Date.parse(summary.week+'T00:00:00+08:00'))!==summary.week||!Array.isArray(summary.days)||summary.days.length<1||summary.days.length>7||!Number.isInteger(summary.seconds)||summary.seconds<=0)throw new Error('周信阅读汇总无效');
 const dates=weeklyDates(summary.week);const seen=new Set<string>();let seconds=0;
 for(const day of summary.days){if(!day||!dates.includes(day.date)||seen.has(day.date)||!Number.isInteger(day.seconds)||day.seconds<=0)throw new Error('周信阅读日期无效');seen.add(day.date);seconds+=day.seconds;}
 if(seconds!==summary.seconds)throw new Error('周信时长汇总不一致');
}
export async function loadWeeklyLetters(before: string): Promise<{weeks:WeeklySummary[];hasMore:boolean}> {
 const reply=await request('weeklyLetters',before?{before}:{});if(reply.weeklyVersion!==1||!Array.isArray(reply.weeks)||typeof reply.hasMore!=='boolean')throw new Error('周信服务需要更新，请部署 reading 云函数');
 reply.weeks.forEach(validateWeek);
 const combined=new Map(cachedWeeklyLetters().map(week=>[week.week,week]));for(const week of reply.weeks)combined.set(week.week,week);
 wx.setStorageSync(storageKey(),Array.from(combined.values()).sort((a,b)=>b.week.localeCompare(a.week)));
 return {weeks:reply.weeks,hasMore:reply.hasMore};
}
export async function loadWeeklyLetter(week: string): Promise<WeeklyView | null> {
 const reply=await request('weeklyLetter',{week});if(reply.weeklyVersion!==1||reply.letter===undefined)throw new Error('周信服务需要更新，请部署 reading 云函数');if(reply.letter===null)return null;
 validateWeek(reply.letter);if(reply.letter.week!==week||!Number.isInteger(reply.letter.notes)||reply.letter.notes<0)throw new Error('周信内容返回无效');return weeklyView(reply.letter);
}
