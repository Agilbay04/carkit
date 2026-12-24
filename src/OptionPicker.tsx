import {useId,useState} from 'react';
import {ConfirmDialog} from './ConfirmDialog';
import {Field} from './DocumentStyle';
import './option-picker.css';

export function OptionPicker({id:givenId,label,title,value,options,onChange,cancelLabel,disabled=false}:{
 id?:string;label:string;title:string;value:string;options:{value:string;label:string}[];onChange:(value:string)=>void;cancelLabel:string;disabled?:boolean;
}){
 const generatedId=useId(),id=givenId??generatedId;
 const [open,setOpen]=useState(false);
 const selected=options.find(option=>option.value===value);
 return <Field id={id} label={label}>
  <button id={id} className="button option-picker" type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><span>{selected?.label??title}</span><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
  {open&&<ConfirmDialog title={title} cancel={()=>setOpen(false)} actions={<button className="button" type="button" onClick={()=>setOpen(false)}>{cancelLabel}</button>}>
   <div className="option-picker-list" role="group" aria-label={label}>{options.map(option=><button type="button" key={option.value} className="button" aria-pressed={option.value===value} onClick={()=>{onChange(option.value);setOpen(false);}}>{option.label}</button>)}</div>
  </ConfirmDialog>}
 </Field>;
}
