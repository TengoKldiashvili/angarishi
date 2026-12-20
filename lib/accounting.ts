export type Product={id:string;sku:string;name:string;quantity:number;value:number};
export type Line={account:string;debit:number;credit:number};
export type Entry={id:string;date:string;description:string;lines:Line[]};
export type Transaction={id:string;type:'purchase'|'sale';date:string;productId:string;productName:string;quantity:number;total:number;counterparty:string;settled:boolean;cost:number};
export type BankRow={id:string;date:string;description:string;amount:number;reference:string;matched:string|null};
export type State={products:Product[];entries:Entry[];transactions:Transaction[];bankRows:BankRow[];audit:{id:string;date:string;action:string}[]};
export const emptyState=():State=>({products:[],entries:[],transactions:[],bankRows:[],audit:[]});
export const accountNames:Record<string,string>={'1210':'საბანკო ანგარიში','1410':'მოთხოვნები კლიენტების მიმართ','1610':'საქონელი','3110':'მომწოდებლების ვალდებულებები','6110':'გაყიდვების შემოსავალი','7210':'გაყიდული საქონლის თვითღირებულება'};
function insist(ok:unknown,message:string):asserts ok{if(!ok)throw new Error(message)}
export function cents(v:unknown){const s=String(v??'').trim();insist(/^\d+(\.\d{1,2})?$/.test(s),'თანხა მიუთითე მაქსიმუმ ორი ათწილადით');const n=Math.round(Number(s)*100);insist(Number.isSafeInteger(n)&&n>0&&n<=10000000000,'თანხა უნდა იყოს დადებითი და დასაშვებ დიაპაზონში');return n}
function name(v:unknown,max=160){const s=String(v??'').trim();insist(s.length>0&&s.length<=max,'შეავსე ტექსტური ველები');return s}
function date(v:unknown){const s=String(v??'');insist(/^\d{4}-\d{2}-\d{2}$/.test(s)&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s,'თარიღი არასწორია');return s}
function journal(s:State,id:string,d:string,description:string,lines:Line[]){insist(lines.every(l=>Number.isSafeInteger(l.debit)&&Number.isSafeInteger(l.credit)&&l.debit>=0&&l.credit>=0),'არასწორი საბუღალტრო თანხა');insist(lines.reduce((a,l)=>a+l.debit-l.credit,0)===0,'ჟურნალი დაუბალანსებელია');s.entries.unshift({id,date:d,description,lines})}
export function applyAction(original:State,action:string,p:Record<string,unknown>,id:string,now:string):State{
 const s=structuredClone(original); insist(s.transactions.length<10000&&s.products.length<2000,'საწყისი ვერსიის ჩანაწერების ლიმიტი მიღწეულია');
 let label='';
 if(action==='product'){
 const sku=name(p.sku,40);insist(!s.products.some(x=>x.sku.toLowerCase()===sku.toLowerCase()),'ეს SKU უკვე არსებობს');s.products.push({id,sku,name:name(p.name),quantity:0,value:0});label='საქონელი დაემატა: '+sku;
 } else if(action==='purchase'||action==='sale'){
 const product=s.products.find(x=>x.id===p.productId);insist(product,'აირჩიე საქონელი');const q=Number(p.quantity);insist(Number.isSafeInteger(q)&&q>0&&q<=1000000,'რაოდენობა უნდა იყოს დადებითი მთელი რიცხვი');const total=cents(p.total);const d=date(p.date);const party=name(p.counterparty);let cost=0;
 if(action==='purchase'){
 product.quantity+=q;product.value+=total;insist(Number.isSafeInteger(product.value)&&Number.isSafeInteger(product.quantity),'რაოდენობა ან თანხა მეტისმეტად დიდია');journal(s,id,d,'შესყიდვა · '+product.name,[{account:'1610',debit:total,credit:0},{account:'3110',debit:0,credit:total}]);
 }else{
 insist(product.quantity>=q,'გასაყიდად საკმარისი მარაგი არ გაქვს');cost=q===product.quantity?product.value:Math.round(product.value*q/product.quantity);product.quantity-=q;product.value-=cost;
 journal(s,id,d,'გაყიდვა · '+product.name,[{account:'1410',debit:total,credit:0},{account:'6110',debit:0,credit:total},{account:'7210',debit:cost,credit:0},{account:'1610',debit:0,credit:cost}]);
 }
 s.transactions.unshift({id,type:action,date:d,productId:product.id,productName:product.name,quantity:q,total,counterparty:party,settled:false,cost});label=(action==='purchase'?'შესყიდვა':'გაყიდვა')+' აღირიცხა';
 }else if(action==='bank-import'){
 const rows=parseCSV(String(p.csv??''));insist(rows.length>=2&&rows.length<=501,'CSV უნდა შეიცავდეს 1–500 ოპერაციას');insist(rows[0].join(',')==='date,description,amount,reference','სვეტები: date,description,amount,reference');let count=0;
 const seen=new Set(s.bankRows.map(x=>x.reference));
 for(const r of rows.slice(1)){insist(r.length===4,'CSV მწკრივის ფორმატი არასწორია');const ref=name(r[3],100);const d=date(r[0]);const desc=name(r[1]);insist(/^-?\d+(\.\d{1,2})?$/.test(r[2]),'CSV თანხის ფორმატი არასწორია');const amount=cents(r[2].replace(/^-/,'') )*(r[2].startsWith('-')?-1:1);if(seen.has(ref))continue;seen.add(ref);s.bankRows.unshift({id:id+'-'+count++,date:d,description:desc,amount,reference:ref,matched:null})}
 label='საბანკო CSV: დაემატა '+count+' ოპერაცია';
 }else if(action==='match'){
 const bank=s.bankRows.find(x=>x.id===p.bankId);const tx=s.transactions.find(x=>x.id===p.transactionId);insist(bank&&tx,'ოპერაცია ვერ მოიძებნა');insist(!bank.matched&&!tx.settled,'ოპერაცია უკვე შეჯერებულია');insist(bank.amount===(tx.type==='sale'?tx.total:-tx.total),'თანხა ან მიმართულება არ ემთხვევა');
 journal(s,id,bank.date,'ამონაწერის შეჯერება · '+bank.reference,tx.type==='sale'?[{account:'1210',debit:tx.total,credit:0},{account:'1410',debit:0,credit:tx.total}]:[{account:'3110',debit:tx.total,credit:0},{account:'1210',debit:0,credit:tx.total}]);bank.matched=tx.id;tx.settled=true;label='ამონაწერი შეჯერდა: '+bank.reference;
 }else {throw new Error('ქმედება არ არის მხარდაჭერილი')}
 s.audit.unshift({id,date:now,action:label});return s;
}
export function parseCSV(input:string):string[][]{
 const src=input.replace(/^\uFEFF/,'');const rows:string[][]=[];let row:string[]=[],field='',quoted=false;
 for(let i=0;i<src.length;i++){const c=src[i];if(c==='"'){if(quoted&&src[i+1]==='"'){field+='"';i++}else{insist(quoted||field.length===0,'CSV ბრჭყალები არასწორია');quoted=!quoted}}else if(c===','&&!quoted){row.push(field.trim());field=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&src[i+1]==='\n')i++;row.push(field.trim());if(row.some(Boolean))rows.push(row);row=[];field=''}else field+=c}
 insist(!quoted,'CSV ბრჭყალები არ არის დახურული');row.push(field.trim());if(row.some(Boolean))rows.push(row);return rows;
}
export function trialBalance(s:State){const totals:Record<string,{debit:number;credit:number}>={};for(const e of s.entries)for(const l of e.lines){totals[l.account]??={debit:0,credit:0};totals[l.account].debit+=l.debit;totals[l.account].credit+=l.credit}return Object.entries(totals).sort().map(([code,v])=>({code,name:accountNames[code]??code,...v,balance:v.debit-v.credit}))}
