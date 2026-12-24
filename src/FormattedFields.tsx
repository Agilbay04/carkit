import {useId,useMemo,useState} from 'react';
import {AsYouType,getCountries,getCountryCallingCode,parsePhoneNumberFromString,type CountryCode} from 'libphonenumber-js';
import {Field} from './DocumentStyle';
import {useLanguage} from './language';
import {currencies,defaultCurrency,formatAmount} from './financial-format';

export function PhoneField({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
 const {lang}=useLanguage(), id=useId(),[preferred,setPreferred]=useState<CountryCode>('ID');
 const options=useMemo(()=>{const names=new Intl.DisplayNames([lang],{type:'region'});return getCountries().map(code=>({code,name:names.of(code)??code})).sort((a,b)=>a.name.localeCompare(b.name,lang));},[lang]);
 const parsed=value.startsWith('+')?parsePhoneNumberFromString(value):undefined;
 const country=parsed?.country??preferred, prefix=getCountryCallingCode(country);
 const digits=value.startsWith(`+${prefix}`)?value.slice(prefix.length+1).replace(/\D/g,''):value.replace(/\D/g,'');
 const shown=digits?new AsYouType(country).input(digits):'';
 function update(text:string){
  const international=text.trimStart().startsWith('+');
  const clean=text.replace(/\D/g,'');
  if(international){const candidate=parsePhoneNumberFromString(`+${clean}`);if(candidate?.country)setPreferred(candidate.country);onChange(clean?`+${clean.slice(0,15)}`:'');return;}
  const domestic=clean.slice(0,15-prefix.length);
  const number=parsePhoneNumberFromString(domestic,country);
  onChange(domestic?(number?.countryCallingCode===prefix?number.number:`+${prefix}${domestic}`):'');
 }
 return <div className="editor-inline-fields">
  <Field id={`${id}-country`} label={lang==='en'?'Calling code':'Kode telepon'}><select id={`${id}-country`} value={country} onChange={e=>{const next=e.target.value as CountryCode;setPreferred(next);if(digits)onChange(`+${getCountryCallingCode(next)}${digits.slice(0,15-getCountryCallingCode(next).length)}`);}}>{options.map(({code,name})=><option value={code} key={code}>{name} (+{getCountryCallingCode(code)})</option>)}</select></Field>
  <Field id={id} label={label}><input id={id} type="tel" inputMode="tel" autoComplete="tel-national" value={shown} onKeyDown={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.length===1&&/[^0-9]/.test(e.key))e.preventDefault();}} onChange={e=>update(e.target.value)} placeholder={country==='ID'?'812 3456 7890':undefined}/></Field>
 </div>;
}
export function CurrencyField({value=defaultCurrency,name,onChange}:{value?:string;name?:string;onChange?:(value:string)=>void}){
 const {lang}=useLanguage(),id=useId(),favorites=['IDR','USD','EUR','SGD','MYR','AUD','GBP','JPY'];
 return <Field id={id} label={lang==='en'?'Currency':'Mata uang'}><select id={id} name={name} value={onChange?value:undefined} defaultValue={onChange?undefined:value} onChange={e=>onChange?.(e.target.value)}>{[...favorites,...currencies.filter(c=>!favorites.includes(c))].map(code=><option value={code} key={code}>{code}</option>)}</select></Field>;
}
export function MoneyField({label,value,initial='',onChange,name,placeholder}:{label:string;value?:string;initial?:string;onChange?:(s:string)=>void;name?:string;placeholder?:string}){
 const {lang}=useLanguage(),id=useId(),[local,setLocal]=useState(initial),[focused,setFocused]=useState(false),[draft,setDraft]=useState('');
 const amount=value??local, decimal=lang==='id'?',':'.';
 function change(text:string){
  if(!/^\d{0,15}(?:[.,]\d{0,2})?$/.test(text))return;
  setDraft(text);const raw=text.replace(',','.').replace(/\.$/,'').replace(/^\./,'0.');setLocal(raw);onChange?.(raw);
 }
 return <Field id={id} label={label}>{name&&<input type="hidden" name={name} value={amount}/>}<input id={id} type="text" inputMode="decimal" value={focused?draft:formatAmount(amount,lang)} placeholder={placeholder} onFocus={()=>{setDraft(amount.replace('.',decimal));setFocused(true);}} onBlur={()=>setFocused(false)} onChange={e=>change(e.target.value)}/></Field>;
}