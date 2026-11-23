import { FeedEntry, ReadingRank, readingDuration, chinaDay } from '../../reading/core';
import { sync, request, showError, stats, events } from '../../reading/store';
function rankRow(value:unknown): ReadingRank {
 if(!value||typeof value!=='object')throw new Error('榜单记录为空，请刷新或更新 reading 云函数');
 const entry=value as ReadingRank;
 if(typeof entry.id!=='string'||typeof entry.name!=='string'||!Number.isFinite(entry.seconds)||entry.seconds<0||!Number.isInteger(entry.days)||entry.days<0||!Number.isInteger(entry.rank)||entry.rank<0||typeof entry.mine!=='boolean')throw new Error('榜单记录不完整，请刷新或更新 reading 云函数');
 return entry;
}
Page({
 data:{tab:'feed',scope:'week' as 'week'|'all',mine:null as (ReadingRank & {duration:string})|null,todayNote:'',busy:false,error:'',entries:[] as Array<FeedEntry & {minutes:number}>,rank:[] as Array<ReadingRank & {duration:string}>,stats:{days:0,minutes:0}},
 onShow():void{this.setData({stats:stats()});this.load();},
 async load():Promise<void>{
  this.setData({busy:true,error:''});
  try{
   await sync();
   const result=await request(this.data.tab==='feed'?'feed':'rank',this.data.tab==='rank'?{scope:this.data.scope}:{});
   if(result.socialVersion!==2)throw new Error('同读服务需要更新，请重新部署 reading 云函数后再刷新');
   if(this.data.tab==='feed'){
    const localSeconds=events().filter(entry=>chinaDay(entry.startedAt)===chinaDay(Date.now())).reduce((sum,entry)=>sum+entry.seconds,0);
    const seconds=result.todaySeconds;
    if(typeof seconds!=='number')throw new Error('云端未返回今日阅读统计，请刷新重试');
    if(localSeconds>0&&seconds===0)throw new Error('本机有今日阅读记录，但云端尚未查询到。请点击重试同步；记录仍保存在本机');
    this.setData({entries:((result.entries||[]) as FeedEntry[]).map(entry=>({...entry,minutes:Math.floor(entry.seconds/60)})),todayNote:seconds>0?'我的今日记录已同步，阅读 '+readingDuration(seconds):'今日尚无已同步的阅读记录'});
   }else{
    if(result.scope!==this.data.scope||!result.mine)throw new Error('云端榜单返回不完整，请刷新重试');
    if(!Array.isArray(result.entries))throw new Error('云端未返回榜单列表，请刷新重试');
    const entries=result.entries.map(rankRow);const mine=rankRow(result.mine);
    this.setData({rank:entries.map(entry=>({...entry,duration:readingDuration(entry.seconds)})),mine:{...mine,duration:readingDuration(mine.seconds)}});
   }
  }catch(error){this.setData({error:error instanceof Error?error.message:'大厅暂未加载',...(this.data.tab==='rank'?{rank:[],mine:null}:{})});}
  finally{this.setData({busy:false});}
 },
 onScope(event:WechatMiniprogram.TouchEvent):void{if(this.data.busy)return;this.setData({scope:event.currentTarget.dataset.scope,mine:null,rank:[]});this.load();},
 async onPullDownRefresh():Promise<void>{try{await this.load();}finally{wx.stopPullDownRefresh();}},
 onTab(event:WechatMiniprogram.TouchEvent):void{if(this.data.busy)return;this.setData({tab:event.currentTarget.dataset.tab});this.load();},
 async onBlock(event:WechatMiniprogram.TouchEvent):Promise<void>{const item=this.data.entries.find(e=>e.id===event.currentTarget.dataset.id);if(!item||item.mine)return;const answer=await wx.showModal({title:'屏蔽这位读友？',content:'将隐藏对方动态，并停止接收对方的番茄邀请。',confirmText:'屏蔽'});if(!answer.confirm)return;try{await request('block',{target:item.userId});await this.load();}catch(error){showError(error);}},
 async onStar(event:WechatMiniprogram.TouchEvent):Promise<void>{if(this.data.busy)return;const item=this.data.entries.find(e=>e.id===event.currentTarget.dataset.id);if(!item||item.mine)return;this.setData({busy:true});try{await request('star',{target:item.id,enabled:!item.starred});await this.load();}catch(error){showError(error);}finally{this.setData({busy:false});}},
 async onTomato(event:WechatMiniprogram.TouchEvent):Promise<void>{const item=this.data.entries.find(e=>e.id===event.currentTarget.dataset.id);if(!item||item.mine||this.data.busy)return;if(item.tomatoSent){wx.showToast({title:'今天已经送过啦',icon:'none'});return;}const choice=await wx.showActionSheet({itemList:['我读了一小段，等你有空一起。','今天读一点点，也很好。','不着急，回来接着读就好。']}).catch(()=>null);if(!choice)return;this.setData({busy:true});try{await request('tomato',{target:item.userId,message:choice.tapIndex});wx.showToast({title:'元气番茄已送出',icon:'none'});await this.load();}catch(error){showError(error);}finally{this.setData({busy:false});}},
 onRead():void{wx.switchTab({url:'/pages/reading-home/reading-home'});}
});
