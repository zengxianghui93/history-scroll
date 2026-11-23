import { WeeklyView } from './week-types';

/** 分享仅绘制汇总数据，不读取书名或私人感想正文。 */
export async function drawWeeklyShare(canvas: WechatMiniprogram.Canvas, letter: WeeklyView, owner: WechatMiniprogram.Component.TrivialInstance): Promise<string> {
  canvas.width=750;canvas.height=1200;
  const context=canvas.getContext('2d');
  context.fillStyle='#f4f0df';context.fillRect(0,0,750,1200);
  context.strokeStyle='#d8d5bf';context.lineWidth=1;
  for(let x=0;x<750;x+=12){context.beginPath();context.moveTo(x,0);context.lineTo(x,1200);context.stroke();}
  context.fillStyle='#f4f0dfdd';context.fillRect(0,0,750,1200);
  context.strokeStyle='#a9ae8b';context.setLineDash([8,8]);context.beginPath();context.moveTo(42,38);context.lineTo(42,1162);context.stroke();context.setLineDash([]);
  context.fillStyle='#2e4f43';context.font='48px serif';context.fillText('这一周，读过了',88,145);
  context.font='24px sans-serif';context.fillStyle='#7a8469';context.fillText(letter.week.slice(0,4)+' 年　'+letter.dateLabel,88,205);
  context.strokeStyle='#d2d3ba';context.beginPath();context.moveTo(88,245);context.lineTo(662,245);context.stroke();
  context.font='27px sans-serif';context.fillText('写给愿意翻开书的自己：',88,307);
  context.fillStyle='#40583c';context.font='36px serif';context.fillText('你在 '+letter.daysCount+' 天里翻开过书，',88,390);
  context.font='32px serif';context.fillText('为阅读留下了 '+letter.duration+'。',88,455);
  for(let index=0;index<letter.calendar.length;index++){
    const day=letter.calendar[index];const x=88+index*84;
    context.font='23px sans-serif';context.fillStyle='#889277';context.fillText(day.label,x+10,555);
    context.fillStyle=day.read?'#7f926f':'#e3e5d1';context.fillRect(x,585,50,59);
    context.fillStyle=day.read?'#fbf7e5':'#9ca58c';context.font='25px serif';context.fillText(day.read?'读':'—',x+12,624);
  }
  if(letter.notes>0){context.font='26px sans-serif';context.fillStyle='#7a8469';context.fillText('还留下了 '+letter.notes+' 段自己的想法。',88,730);}
  context.fillStyle='#627557';context.font='30px serif';context.fillText('不必每天都有空。',88,850);context.fillText('下周想读的时候，接着这一页。',88,906);
  context.font='26px sans-serif';context.fillStyle='#8a9178';context.fillText('大千小卷',446,1080);
  context.strokeStyle='#a95648';context.lineWidth=3;context.strokeRect(582,1034,78,72);context.strokeRect(588,1040,66,60);context.font='25px serif';context.fillStyle='#a95648';context.fillText('读过',596,1080);
  const result=await new Promise<WechatMiniprogram.CanvasToTempFilePathSuccessCallbackResult>((resolve,reject):void=>{wx.canvasToTempFilePath({canvas,fileType:'jpg',quality:.95,success:resolve,fail:reject},owner);});
  return result.tempFilePath;
}
