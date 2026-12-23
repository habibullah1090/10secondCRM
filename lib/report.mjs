import {round,sum,day,active,keyFor,phone} from './books.mjs'
export const between=(x,from,to)=>x.date>=from&&x.date<=to
export const divide=(a,b)=>b?round(a/b):null
export const daysBetween=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
export function report(b,L,from,to){
 const within=x=>between(x,from,to),all=Object.values(L.orders).filter(within),placed=all.filter(active),delivered=placed.filter(x=>x.status==='Delivered'),returned=placed.filter(x=>x.status==='Returned')
 const spend=b.Spend.filter(within),expenses=b.Money.filter(x=>within(x)&&x.type==='Expense'&&!x.reversed)
 const ads=sum(spend,'amount'),before=sum(all,'real'),expense=sum(expenses,'amount'),sales=sum(delivered,'revenue')
 const pstats=Object.values(L.stock).map(p=>({id:p.id,name:p.name,units:0,net:0,sales:0,margin:0,ads:0,stock:p.valuation}))
 const campaigns=b.Campaigns.map(c=>{
 const os=placed.filter(o=>o.campaign===c.id),ds=os.filter(o=>o.status==='Delivered')
 const cost=sum(spend.filter(a=>a.campaign===c.id),'amount'),gross=sum(os,'total'),revenue=sum(ds,'revenue'),margin=sum(all.filter(o=>o.campaign===c.id),'real')
 let left=cost
 os.forEach((o,i)=>{o.ad=i===os.length-1?left:Math.floor(cost*100/os.length)/100;left=round(left-o.ad)})
 if(!os.length&&c.product)pstats.find(p=>p.id===c.product).ads+=cost
 return {...c,placed:os.length,delivered:ds.length,spend:cost,sales:revenue,cpa:divide(cost,ds.length),placedROAS:divide(gross,cost),roas:divide(revenue,cost),margin,profit:round(margin-cost)}
 })
 for(const o of all){
 o.ad=o.ad||0;o.afterAds=round(o.real-o.ad)
 const kept=o.items.map(l=>l.net*(l.qty-l.ret)/l.qty),weight=kept.reduce((a,b)=>a+b,0)
 const weights=weight?kept:o.items.map(l=>l.net||0)
 let sales=o.revenue,margin=o.real,ads=o.ad,remaining=weights.reduce((a,b)=>a+b,0)
 for(const [i,l] of o.items.entries()){
 const p=pstats.find(p=>p.id===l.product),share=remaining?weights[i]/remaining:1/(o.items.length-i)
 if(o.status==='Delivered')p.units+=l.qty-l.ret
 const revenue=round(sales*share),allocation=round(ads*share)
 const recognized=['Delivered','Returned'].includes(o.status)
 const gain=round((margin+(recognized?sum(o.items.slice(i),'cost'):0))*share-(recognized?l.cost:0))
 sales=round(sales-revenue);margin=round(margin-gain);ads=round(ads-allocation);remaining-=weights[i]
 p.sales+=revenue;p.margin+=gain;p.ads+=allocation
 }}
 for(const p of pstats){p.sales=round(p.sales);p.margin=round(p.margin);p.ads=round(p.ads);p.net=round(p.margin-p.ads)}
 const ids=delivered.map(keyFor).filter(Boolean),known=[...new Set(ids)],repeat=known.filter(k=>ids.filter(i=>i===k).length>1).length
 return {all,placed,delivered,returned,sales,ads,before,expense,net:round(before-ads-expense),campaigns,pstats,spend,known:known.length,repeat,provisional:placed.some(o=>o.provisional)}
}
export function parseText(raw,products){
 const t=raw.replace(/[০-৯]/g,x=>String('০১২৩৪৫৬৭৮৯'.indexOf(x))),match=t.match(/(?:\+?88)?01[3-9](?:[ -]?\d){8}/)
 const get=key=>t.match(new RegExp('(?:^|\\n)(?:'+key+')\\s*[:=-]\\s*([^\\n]+)','i'))?.[1]?.trim()
 const found=products.filter(p=>[p.name,p.sku].some(v=>t.toLowerCase().includes(v.toLowerCase())))
 const changes={customer:get('name|customer|নাম')||'Guest',address:get('address|ঠিকানা')||'',phone:phone(match?.[0]),external:get('order id|invoice')||''}
 return {changes,found,qty:Number(get('qty|quantity|পরিমাণ'))||1}
}
