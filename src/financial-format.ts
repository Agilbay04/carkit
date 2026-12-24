export const currencies = Intl.supportedValuesOf('currency');
export const defaultCurrency='IDR';
export function formatAmount(value:string,lang:'id'|'en'){
 const match=/^(\d{1,15})(?:\.(\d{1,2}))?$/.exec(value);
 if(!match)return value;
 const formatter=new Intl.NumberFormat(lang==='id'?'id-ID':'en-US');
 return formatter.format(BigInt(match[1]!))+(match[2]?(lang==='id'?',':'.')+match[2]:'');
}
export function moneyText(value:string,code:string|undefined,lang:'id'|'en'){
 return code&&value?`${code} ${formatAmount(value,lang)}`:value;
}
