const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
exports.createReadingCloudHarness=()=>{
 const tables=new Map();let user='reader-a';let nullEmptyAggregates=false;let serial=Promise.resolve();
 const table=name=>{if(!tables.has(name))tables.set(name,new Map());return tables.get(name);};
 const field=(entry,key)=>key.split('.').reduce((value,part)=>value?.[part],entry);
 const matches=(entry,where)=>Object.entries(where).every(([key,value])=>{const actual=field(entry,key);if(value&&typeof value==='object'&&value.op){if(value.op==='gt')return actual>value.value;if(value.op==='gte')return actual>=value.value;if(value.op==='lt')return actual<value.value;if(value.op==='neq')return actual!==value.value;if(value.op==='nin')return !value.value.includes(actual);}return actual===value;});
 const command={lt:value=>({op:'lt',value}),neq:value=>({op:'neq',value}),gt:value=>({op:'gt',value}),gte:value=>({op:'gte',value}),nin:value=>({op:'nin',value}),aggregate:{sum:value=>({sum:value})}};
 const aggregate=name=>{
  const stages=[];const pipeline={};
  for(const method of ['match','group','lookup','unwind','sort','limit','count'])pipeline[method]=value=>{stages.push({method,value});return pipeline;};
  pipeline.end=async()=>{
   let rows=[...table(name)].map(([id,data])=>({...structuredClone(data),_id:id}));
   for(const {method,value} of stages){
    if(method==='match')rows=rows.filter(row=>matches(row,value));
    if(method==='group'){const groups=new Map();for(const row of rows){const id=field(row,value._id.slice(1));if(!groups.has(id))groups.set(id,{_id:id});const result=groups.get(id);for(const [key,operation]of Object.entries(value))if(key!=='_id'){const increment=typeof operation.sum==='string'?field(row,operation.sum.slice(1)):operation.sum;result[key]=(result[key]||0)+increment;}}rows=[...groups.values()];}
    if(method==='lookup')rows=rows.map(row=>({...row,[value.as]:[...table(value.from)].map(([id,data])=>({...structuredClone(data),_id:id})).filter(other=>field(other,value.foreignField)===field(row,value.localField))}));
    if(method==='unwind'){const key=value.slice(1);rows=rows.flatMap(row=>(row[key]||[]).map(item=>({...row,[key]:item})));}
    if(method==='sort')rows.sort((a,b)=>{for(const [key,direction]of Object.entries(value)){if(field(a,key)<field(b,key))return -direction;if(field(a,key)>field(b,key))return direction;}return 0;});
    if(method==='limit')rows=rows.slice(0,value);
    if(method==='count')rows=rows.length?[{[value]:rows.length}]:[];
   }
   return {list:!rows.length&&nullEmptyAggregates?null:rows,errMsg:'collection.aggregate:ok'};
  };return pipeline;
 };
 const collection=name=>{
  const ref=id=>({id,get:async()=>({data:table(name).has(id)?structuredClone({...table(name).get(id),_id:id}):null}),set:async({data})=>{if('_id'in data)throw Error('不能设置 _id');table(name).set(id,structuredClone(data));},update:async({data})=>{if(!table(name).has(id))throw Error('不存在');table(name).set(id,{...table(name).get(id),...structuredClone(data)});},remove:async()=>table(name).delete(id)});
  const query=(where,sort,limit)=>({where:next=>query(next,sort,limit),orderBy:(key,direction)=>query(where,{key,direction},limit),limit:n=>query(where,sort,n),get:async()=>{let entries=[...table(name)].map(([id,data])=>({...structuredClone(data),_id:id})).filter(data=>matches(data,where));if(sort)entries.sort((a,b)=>(a[sort.key]<b[sort.key]?-1:a[sort.key]>b[sort.key]?1:0)*(sort.direction==='desc'?-1:1));return {data:entries.slice(0,limit)};},count:async()=>({total:(await query(where,sort,Infinity).get()).data.length}),remove:async()=>{for(const item of (await query(where,sort,Infinity).get()).data)table(name).delete(item._id);}});
  return {doc:ref,aggregate:()=>aggregate(name),...query({},null,Infinity)};
 };
 const db={command,collection,createCollection:async name=>{table(name);},runTransaction:callback=>{const operation=serial.then(async()=>{const backup=structuredClone(tables);try{return await callback({collection});}catch(error){tables.clear();for(const [name,data]of backup)tables.set(name,data);throw error;}});serial=operation.catch(()=>{});return operation;}};
 const sdk={DYNAMIC_CURRENT_ENV:'test',init:()=>{},getWXContext:()=>({OPENID:user}),database:()=>db};
 const module={exports:{}};const filename=path.join(__dirname,'../cloudfunctions/reading/index.js');
 vm.runInNewContext('(function(require,module,exports){'+fs.readFileSync(filename,'utf8')+'\n})',{console:{error:()=>{}},Date})(name=>name==='wx-server-sdk'?sdk:require(name),module,module.exports);
 return {invoke:data=>module.exports.main(structuredClone(data)),setUser:value=>{user=value;},tables,setNullEmptyAggregates:value=>{nullEmptyAggregates=value;}};
};

