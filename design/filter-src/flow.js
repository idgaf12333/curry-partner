// State and transitions of the recommendation prototype. Rendering is side-effect free.
export const LABEL={method:'合作方式',at:'方便時段',q:'關鍵字',cat:'標籤類別',need:'交流需求',school:'學校',dept:'科系',year:'年級'};
export const initial=()=>({page:'results',filters:{...EMPTY},draft:{...EMPTY},want:'Python',wantDraft:'Python',panel:'',person:'Kelly',index:0});
export const list=(s,f=s.filters)=>ranked(Object.values(DATA),{...DATA.Andrew,wants:[s.want]},f);
export const options=(key)=>({method:['實體','線上'],at:['平日白天','平日晚上','週末白天','週末晚上','時間彈性'],cat:['課程','技能','興趣','外語','運動'],need:['觀念解說','考試準備','筆記交流','找讀書夥伴','找分組組員','技能學習','興趣交流','語言交換','活動夥伴','專案合作'],school:[...new Set(Object.values(DATA).map(p=>p.school))],dept:[...new Set(Object.values(DATA).map(p=>p.dept))],year:['大一','大二','大三','大四','碩士','博士','其他']})[key]||[];
export function transition(state,action,value){const s=JSON.parse(JSON.stringify(state));const [a,k]=action.split(':');switch(a){
 case 'open':s.draft={...s.filters};s.page='sheet';break;
 case 'close':case 'dismiss':s.draft={...s.filters};s.page='results';break;
 case 'more':s.page='advanced';break;case 'field':s.panel=k;s.page='field';break;
 case 'choice': if(!Object.hasOwn(EMPTY,k)||!['sheet','field','advanced'].includes(s.page))return s;s.draft[k]=String(value||'').trim().slice(0,60);if(s.page==='field')s.page='advanced';break;
 case 'keyword':s.draft.q=String(value||'').trim().slice(0,60);break;
 case 'clearDraft':s.draft={...EMPTY};break;case 'apply':s.filters={...s.draft};s.page='results';s.index=0;break;
 case 'remove':if(Object.hasOwn(EMPTY,k))s.filters[k]='';s.index=0;break;case 'clear':s.filters={...EMPTY};s.index=0;break;
 case 'wantEdit':s.wantDraft=s.want;s.page='want';break;case 'wantChoice':if(['Python','日文'].includes(value))s.wantDraft=value;break;case 'wantSave':s.want=s.wantDraft;s.page='results';s.index=0;break;
 case 'person':if(DATA[k]&&k!=='Andrew'){s.person=k;s.page='person';}break;case 'all':s.page='all';break;case 'back':s.page=s.page==='field'?'advanced':s.page==='advanced'?'sheet':s.page==='person'&&s.cameFrom==='all'?'all':'results';break;
 case 'sample':{const next=initial();if(k==='editing'){next.page='sheet';next.draft.method='實體';next.draft.at='平日晚上';}if(k==='applied'){next.filters.method='實體';next.filters.at='平日晚上';}if(k==='empty'){next.filters.at='週末晚上';}return next;}
 }
 if(a==='person')s.cameFrom=state.page;return s;}
