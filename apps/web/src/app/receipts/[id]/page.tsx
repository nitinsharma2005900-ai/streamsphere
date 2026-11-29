'use client';
import { useQuery } from '@tanstack/react-query';
import { Download, Receipt, Printer } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

interface PaymentReceipt {id:string;amount_cents:number;currency:string;status:string;provider:string;provider_tx_id:string;created_at:string;plan_name:string|null;current_period_start:string|null;current_period_end:string|null}
const money = (r: PaymentReceipt) => new Intl.NumberFormat('en-IN',{style:'currency',currency:r.currency}).format(r.amount_cents/100);
export default function ReceiptPage() {
  const {id}=useParams<{id:string}>();
  const {user,loading}=useAuth();
  const receipt=useQuery({queryKey:['receipt',user?.id,id],enabled:Boolean(user&&id),queryFn:()=>apiFetch<{data:PaymentReceipt}>('/subscriptions/receipts/'+encodeURIComponent(id))});
  const r=receipt.data?.data;
  const download=()=>{
    if(!r||!user)return;
    const body=['STREAMSPHERE — SANDBOX PAYMENT RECEIPT','Receipt ID: '+r.id,'Transaction: '+r.provider_tx_id,'Account: '+user.email,'Plan: '+(r.plan_name??'Membership'),'Amount: '+money(r),'Status: '+r.status,'Recorded: '+new Date(r.created_at).toLocaleString('en-IN'),'No real payment was collected. This is not a tax invoice.'].join('\n');
    const url=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='streamsphere-receipt-'+r.id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-10">
    <div className="flex gap-4 text-sm font-semibold text-amber-300 print:hidden"><Link href="/viewer">My dashboard</Link><Link href="/billing">Billing & receipts</Link></div>
    <article className="rounded-3xl border border-white/10 bg-[#14141f] p-6 sm:p-9 print:border-black print:bg-white print:text-black">
      <div className="mb-6 flex items-center gap-3"><Receipt className="h-8 w-8 text-amber-400"/><div><h1 className="text-2xl font-black">StreamSphere payment receipt</h1><p className="text-xs text-stone-400">Sandbox transaction · not a tax invoice</p></div></div>
      {loading||receipt.isLoading?<p>Loading receipt...</p>:!user?<Link href="/login">Sign in to view your own receipt.</Link>:receipt.isError?<div role="alert"><p>Receipt could not be loaded.</p><button onClick={()=>void receipt.refetch()} className="mt-3 underline">Retry</button></div>:r?<><div className="mb-6 rounded-xl border border-amber-400/30 p-4"><p className="text-sm">Recorded amount</p><p className="text-4xl font-black">{money(r)}</p><p className="mt-2 text-sm uppercase">{r.status}</p></div>
      <dl className="space-y-3 text-sm">{[['Receipt ID',r.id],['Transaction reference',r.provider_tx_id],['Customer',user.email],['Membership',r.plan_name??'Membership'],['Recorded at',new Date(r.created_at).toLocaleString('en-IN')],['Period start',r.current_period_start?new Date(r.current_period_start).toLocaleDateString('en-IN'):'—'],['Period end',r.current_period_end?new Date(r.current_period_end).toLocaleDateString('en-IN'):'—'],['Payment provider',r.provider]].map(([k,v])=><div key={k} className="flex flex-wrap justify-between gap-2 border-b border-white/10 py-2"><dt className="text-stone-400 print:text-black">{k}</dt><dd className="break-all font-semibold">{v}</dd></div>)}</dl>
      <p className="mt-6 text-sm text-stone-400 print:text-black">This receipt records a simulated payment for assessment purposes. No real money was charged.</p><div className="mt-6 flex flex-wrap gap-3 print:hidden"><button onClick={download} className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-3 font-bold"><Download size={17}/>Download receipt (.txt)</button><button onClick={()=>window.print()} className="flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 font-bold"><Printer size={17}/>Print / Save PDF</button></div></>:null}
    </article>
  </main>;
}
