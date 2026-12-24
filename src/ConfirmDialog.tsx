import {useEffect,useId,useRef,type ReactNode} from 'react';
import './confirm-dialog.css';
export function ConfirmDialog({title,children,actions,cancel,busy=false}:{title:string;children:ReactNode;actions:ReactNode;cancel:()=>void;busy?:boolean}){
 const id=useId(),ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;const opener=document.activeElement;dialog?.showModal();dialog?.querySelector<HTMLElement>('input:not([disabled]), .actions button:not(.danger):not([disabled])')?.focus();return()=>{dialog?.close();if(opener instanceof HTMLElement&&opener.isConnected)opener.focus();};},[]);
 return <dialog ref={ref} className="confirm-dialog card" aria-labelledby={id} onCancel={e=>{e.preventDefault();if(!busy)cancel();}}><h2 id={id}>{title}</h2><div className="editor-stack">{children}</div><div className="actions">{actions}</div></dialog>;
}