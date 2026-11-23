import { WeeklyView } from '../../reading/week-types';
import { drawWeeklyShare } from '../../reading/weekly-share';
import { showError } from '../../reading/store';

Component({
  properties:{visible:{type:Boolean,value:false},letter:{type:Object},initialOpen:{type:Boolean,value:false}},
  data:{phase:'sealed',exporting:false,exported:'',openTimer:0},
  observers:{visible(visible:boolean):void{clearTimeout(this.data.openTimer);if(visible)this.setData({phase:this.properties.initialOpen?'opened':'sealed',exported:''});}},
  lifetimes:{detached():void{clearTimeout(this.data.openTimer);}},
  methods:{
    noop():void{},
    onClose():void{clearTimeout(this.data.openTimer);this.triggerEvent('close');},
    onOpen():void{if(this.data.phase!=='sealed')return;this.setData({phase:'opening'});this.setData({openTimer:setTimeout(()=>{this.setData({phase:'opened'});},850)});},
    async onShare():Promise<void>{
      const letter=this.properties.letter as WeeklyView|null;if(this.data.exporting||!letter)return;this.setData({exporting:true});
      try{
        const canvas=await new Promise<WechatMiniprogram.Canvas>((resolve,reject):void=>{this.createSelectorQuery().select('#weekly-canvas').fields({node:true,size:true}).exec((result:Array<{node:WechatMiniprogram.Canvas}>):void=>{if(!result[0]?.node){reject(new Error('无法初始化周信分享画布'));return;}resolve(result[0].node);});});
        const exported=await drawWeeklyShare(canvas,letter,this);this.setData({exported});
        await new Promise<void>((resolve,reject):void=>{wx.previewImage({urls:[exported],current:exported,success:()=>resolve(),fail:reject});});
      }catch(error){showError(error);}finally{this.setData({exporting:false});}
    },
    async onSave():Promise<void>{
      if(!this.data.exported)return;
      try{await new Promise<void>((resolve,reject):void=>{wx.saveImageToPhotosAlbum({filePath:this.data.exported,success:()=>resolve(),fail:reject});});wx.showToast({title:'周信已保存',icon:'success'});}
      catch(error){showError(error);}
    }
  }
});
