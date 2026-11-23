import { WeeklyView } from '../../reading/week-types';
import { cachedWeeklyLetters, loadWeeklyLetters, loadWeeklyLetter, previousWeek, wasWeekPrompted, markWeekPrompted, weeklyLabel } from '../../reading/weekly';
import { ReadingBook, Invitation, locate } from '../../reading/core';
import { books, reconcileDeletedJournals, bookView, findBook, importBook, identity, request, showError, stats, sync, syncLabel, move, visibleJournals } from '../../reading/store';
Page({
 data:{weeklyEntry:null as {week:string;label:string}|null,weeklyLetter:null as WeeklyView|null,weeklyVisible:false,book:null as ReturnType<typeof bookView>|null,hasJournal:false,chapter:'',excerpt:'',stats:{days:0,minutes:0},syncText:'',switching:false,library:[] as ReturnType<typeof bookView>[],busy:false,invitations:[] as Invitation[],milestone:''},
 homeVisible:false,weeklyToken:0,
 onShow():void{
   this.homeVisible=true;const token=++this.weeklyToken;this.refresh();
   const milestone:string=wx.getStorageSync('reader_milestone')||''; if(milestone){this.setData({milestone});wx.removeStorageSync('reader_milestone');}
   this.loadWeeklyPrompt(token);
   if(identity())request('inbox',{}).then(reply=>this.setData({invitations:(reply.entries||[]) as Invitation[]})).catch((error:unknown):void=>{console.warn('邀请暂未加载',{error});});
 },
 onHide():void{this.homeVisible=false;this.weeklyToken+=1;},
 onUnload():void{this.homeVisible=false;this.weeklyToken+=1;if(this.data.weeklyVisible)wx.showTabBar({animation:false,fail:error=>console.warn('周信关闭后恢复导航失败',{error})});},
 canPromptWeek(token:number):boolean{return this.homeVisible&&token===this.weeklyToken&&!this.data.weeklyVisible&&!this.data.switching&&!this.data.busy&&!this.data.milestone&&!this.encouragementBusy;},
 async loadWeeklyPrompt(token:number):Promise<void>{
  if(!identity()||!this.canPromptWeek(token))return;
  try{
   await sync();const result=await loadWeeklyLetters('');if(!this.homeVisible||token!==this.weeklyToken)return;
   const newest=result.weeks[0];this.setData({weeklyEntry:newest?{week:newest.week,label:weeklyLabel(newest.week)}:null});
   const target=previousWeek(Date.now());if(!result.weeks.some(week=>week.week===target)||wasWeekPrompted(target)||!this.canPromptWeek(token))return;
   const letter=await loadWeeklyLetter(target);if(!letter||!this.canPromptWeek(token))return;
   await wx.hideTabBar({animation:true});
   if(!this.canPromptWeek(token)){await wx.showTabBar({animation:true});return;}
   this.setData({weeklyLetter:letter,weeklyVisible:true});markWeekPrompted(target);
  }catch(error){console.warn('阅读周信暂未整理完成',{error});}
 },
 async onWeeklyClose():Promise<void>{this.setData({weeklyVisible:false});try{await wx.showTabBar({animation:true});}catch(error){showError(error);}},
 onWeekly():void{this.weeklyToken+=1;wx.navigateTo({url:'/pages/reading-weekly/reading-weekly'+(this.data.weeklyEntry?'?week='+this.data.weeklyEntry.week:'')});},
 refresh():void{reconcileDeletedJournals();
   const newest=cachedWeeklyLetters()[0];this.setData({weeklyEntry:newest?{week:newest.week,label:weeklyLabel(newest.week)}:null});
   const library:ReadingBook[]=books();const active:string=wx.getStorageSync('reader_active');
   const reading:ReadingBook[]=library.filter(book=>book.status==='reading');
   const selected:ReadingBook|undefined=reading.find(book=>book.id===active)||reading[0];
   if(selected)wx.setStorageSync('reader_active',selected.id);else wx.removeStorageSync('reader_active');
   const position=selected?locate(selected):null;
   this.setData({book:selected?bookView(selected):null,hasJournal:!!selected&&visibleJournals().some(entry=>entry.id===selected.id),library:library.map(bookView),chapter:selected&&position?selected.chapters[position.chapter].title:'',excerpt:selected&&position?selected.chapters[position.chapter].text.slice(position.offset,position.offset+70):'',stats:stats(),syncText:syncLabel()});
 },
 async onImport():Promise<void>{
  if(this.data.busy)return;this.weeklyToken+=1;this.setData({busy:true});
  try{
   const result=await importBook();if(!result)return;
   this.setData({busy:false});await this.onClose();
   this.refresh();
   wx.showToast({title:result.status==='existing'?'已切换到这本书':result.status==='updated'?'排版已更新':'书籍导入成功',icon:'success'});
   sync().then(()=>this.refresh()).catch((error:unknown):void=>{console.warn('书籍已保存，本次云同步未完成',{bookId:result.book.id,error});this.refresh();});
  }catch(error){showError(error);this.refresh();}finally{this.setData({busy:false});}
 },
 onRead():void{this.weeklyToken+=1;if(this.data.book)wx.navigateTo({url:'/pages/book-reader/book-reader?id='+this.data.book.id});},
 async onSwitch():Promise<void>{if(this.data.busy)return;this.weeklyToken+=1;try{await wx.hideTabBar({animation:true});this.setData({switching:true});}catch(error){showError(error);}},
 async onClose():Promise<void>{if(this.data.busy)return;this.setData({switching:false});try{await wx.showTabBar({animation:true});}catch(error){showError(error);}},
 noop():void{},
 async onSelect(event:WechatMiniprogram.TouchEvent):Promise<void>{
  if(this.data.busy)return;
  try{
   const book:ReadingBook=findBook(event.currentTarget.dataset.id);
   if(book.status==='complete'){
    const answer=await wx.showModal({title:'再读一遍这本书？',content:'将从第一页开始新的阅读，之前的时长和感想保留。',confirmText:'重新阅读'});
    if(!answer.confirm)return;
    move({...book,status:'reading',position:0,updatedAt:Date.now()});
   }else if(book.status==='paused')move({...book,status:'reading',updatedAt:Date.now()});
   else wx.setStorageSync('reader_active',book.id);
   await this.onClose();this.refresh();
  }catch(error){showError(error);}
 },
 async onSync():Promise<void>{if(this.data.busy)return;this.setData({busy:true});try{await sync();this.refresh();}catch(error){showError(error);this.refresh();}finally{this.setData({busy:false});}},
 encouragementBusy:false,
 async onInvitation():Promise<void>{
  if(this.encouragementBusy)return;const entries=this.data.invitations;if(!entries.length)return;this.encouragementBusy=true;this.weeklyToken+=1;
  try{await wx.showModal({title:'收到新的阅读鼓励',content:entries.map(entry=>entry.name+'：'+entry.message).join('\n\n'),showCancel:false,confirmText:'收到了'});await request('readInbox',{ids:entries.map(entry=>entry.id)});this.setData({invitations:this.data.invitations.filter(entry=>!entries.some(read=>read.id===entry.id))});}
  catch(error){showError(error);}finally{this.encouragementBusy=false;}
 },
 onDismiss():void{this.setData({milestone:''});},
 onJournal():void{this.setData({milestone:''});if(this.data.book&&this.data.hasJournal)wx.navigateTo({url:'/pages/book-journal/book-journal?id='+this.data.book.id});}
});

