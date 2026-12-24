import { pdfMessage } from './pdfMessages';
import type { PdfResult } from './pdfPolicy';
export type { PdfResult } from './pdfPolicy';
export type PdfWorkerEvent = PdfResult | {type:'progress'|'error';message:string} | {type:'preview'|'compressed';page:number;image:Blob};
export function handlePdfJob<Job>(processor:(job:Job,report:(message:string)=>void)=>Promise<PdfResult>){
 const scope=self as unknown as {onmessage:((event:MessageEvent)=>void)|null;postMessage:(message:PdfWorkerEvent,transfer?:Transferable[])=>void};
 scope.onmessage=async({data}:MessageEvent<Job>)=>{
  scope.onmessage=null;
  try{const result=await processor(data,message=>scope.postMessage({type:'progress',message}));scope.postMessage(result,result.type==='complete'?result.outputs.map(output=>output.bytes.buffer):[]);}
  catch(error){scope.postMessage({type:'error',message:error instanceof Error&&error.message?error.message:pdfMessage('notPdf')});}
 };
}
