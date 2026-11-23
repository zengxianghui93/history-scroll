import { WeeklySummary, WeeklyView } from '../../reading/week-types';
import { loadWeeklyLetters, loadWeeklyLetter, weeklyLabel, markWeekPrompted } from '../../reading/weekly';
import { readingDuration } from '../../reading/core';
import { sync, showError } from '../../reading/store';

interface WeekRow {week:string;year:string;dateLabel:string;duration:string;days:number}
function row(summary:WeeklySummary):WeekRow{return {week:summary.week,year:summary.week.slice(0,4),dateLabel:weeklyLabel(summary.week),duration:readingDuration(summary.seconds),days:summary.days.length};}
Page({
 data:{weeks:[] as WeekRow[],hasMore:false,busy:false,error:'',visible:false,letter:null as WeeklyView|null},
 onLoad(query:Record<string,string>):void{this.initialize(query.week||'');},
 async initialize(week:string):Promise<void>{
  if(this.data.busy)return;this.setData({busy:true,error:''});
  try{await sync();const result=await loadWeeklyLetters('');this.setData({weeks:result.weeks.map(row),hasMore:result.hasMore});if(week){const letter=await loadWeeklyLetter(week);if(!letter)throw new Error('这一周还没有可生成周信的阅读记录');this.setData({letter,visible:true});markWeekPrompted(letter.week);}}
  catch(error){this.setData({error:error instanceof Error?error.message:'周信暂未加载'});}finally{this.setData({busy:false});}
 },
 onRetry():void{this.initialize('');},
 async onMore():Promise<void>{
  if(this.data.busy||!this.data.hasMore||!this.data.weeks.length)return;this.setData({busy:true,error:''});
  try{const result=await loadWeeklyLetters(this.data.weeks[this.data.weeks.length-1].week);const combined=new Map(this.data.weeks.map(week=>[week.week,week]));for(const week of result.weeks)combined.set(week.week,row(week));this.setData({weeks:Array.from(combined.values()),hasMore:result.hasMore});}
  catch(error){this.setData({error:error instanceof Error?error.message:'历史周信暂未加载'});}finally{this.setData({busy:false});}
 },
 async onOpen(event:WechatMiniprogram.TouchEvent):Promise<void>{
  if(this.data.busy)return;this.setData({busy:true});
  try{const letter=await loadWeeklyLetter(event.currentTarget.dataset.week);if(!letter)throw new Error('这一周没有已同步的阅读记录');this.setData({letter,visible:true});markWeekPrompted(letter.week);}catch(error){showError(error);}finally{this.setData({busy:false});}
 },
 onClose():void{this.setData({visible:false});},
 onRead():void{wx.switchTab({url:'/pages/reading-home/reading-home'});}
});
