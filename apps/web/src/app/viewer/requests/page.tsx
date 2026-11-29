'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {LifeBuoy,Send} from 'lucide-react';
import {useAuth} from '@/context/AuthContext';
import {ApiError,apiFetch} from '@/lib/api';
type RequestItem={id:string;subject:string;category:string;status:string;description:string;resolution_note:string|null;created_at:string};
const CATEGORIES=[['billing','Subscription & billing'],['playback','Video playback'],['device_limit','Device access'],['account','Account assistance'],['refund','Sandbox refund request']];
export default function RequestsPage(){
  const {user,loading}=useAuth();
  const qc=useQueryClient();
  const [subject,setSubject]=useState('');
  const [category,setCategory]=useState('billing');
  const [description,setDescription]=useState('');
  const [notice,setNotice]=useState('');
  const requests=useQuery({queryKey:['my-support-requests',user?.id],enabled:!!user,queryFn:()=>apiFetch<{data:RequestItem[]}>('/subscriptions/support-requests')});
  const submit=useMutation({mutationFn:()=>apiFetch<{data:RequestItem}>('/subscriptions/support-requests',{method:'POST',body:JSON.stringify({subject,category,description})}),onSuccess:async(r)=>{setNotice('Request submitted. Reference: '+r.data.id);setSubject('');setDescription('');await qc.invalidateQueries({queryKey:['my-support-requests',user?.id]});}});
  if(loading)return <p className="p-10">Loading account...</p>;
  if(!user)return <div className="p-10 text-center"><Link href="/login">Sign in to submit a request</Link></div>;
  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-10">
    <Link href="/viewer" className="text-sm font-semibold text-amber-300">← My dashboard</Link>
    <header><h1 className="flex items-center gap-3 text-3xl font-black"><LifeBuoy className="text-amber-400"/>My support requests</h1><p className="mt-2 text-sm text-stone-400">Submit applications for subscription, playback, account or sandbox refund assistance. Track replies from the Subscription Support workspace.</p></header>
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.2fr]">
      <form onSubmit={e=>{e.preventDefault();setNotice('');submit.mutate();}} className="space-y-4 rounded-2xl border border-white/10 bg-[#14141f] p-6">
        <h2 className="text-xl font-bold">New application</h2>
        <label className="block text-sm">Category<select value={category} onChange={e=>setCategory(e.target.value)} className="mt-2 block w-full rounded-xl border border-white/10 bg-[#0d0d14] p-3">{CATEGORIES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="block text-sm">Subject<input required minLength={5} maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#0d0d14] p-3"/></label>
        <label className="block text-sm">Description<textarea required minLength={10} maxLength={2000} rows={5} value={description} onChange={e=>setDescription(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#0d0d14] p-3"/></label>
        <p className="text-xs text-stone-400">Do not include passwords, card numbers or other secrets. Refund requests are reviewed, not automatically granted.</p>
        {notice&&<p role="status" className="break-words text-sm text-amber-300">{notice}</p>}
        {submit.isError&&<p role="alert" className="text-sm text-rose-300">{submit.error instanceof ApiError?submit.error.message:'Unable to submit. Please retry.'}</p>}
        <button disabled={submit.isPending} className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 p-3 font-bold disabled:opacity-50"><Send size={16}/>{submit.isPending?'Submitting...':'Submit application'}</button>
      </form>
      <section className="space-y-4"><div className="flex justify-between"><h2 className="text-xl font-bold">Application history</h2><button onClick={()=>void requests.refetch()} className="text-sm text-amber-300">{requests.isFetching?'Loading...':'Refresh'}</button></div>
        {requests.isError?<p role="alert">Could not load requests. Use Refresh to retry.</p>:requests.isLoading?<p>Loading applications...</p>:!requests.data?.data.length?<p className="rounded-2xl border border-white/10 p-6 text-stone-400">No support applications submitted yet.</p>:requests.data.data.map(t=><article key={t.id} className="rounded-2xl border border-white/10 bg-[#14141f] p-5"><div className="flex flex-wrap justify-between gap-3"><h3 className="font-bold">{t.subject}</h3><span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase text-amber-300">{t.status.replaceAll('_',' ')}</span></div><p className="mt-2 text-xs text-stone-400">{t.category.replaceAll('_',' ')} · {new Date(t.created_at).toLocaleString('en-IN')}</p><p className="mt-3 whitespace-pre-wrap text-sm">{t.description}</p>{t.resolution_note&&<p className="mt-4 rounded-xl bg-white/5 p-3 text-sm"><strong>Support response:</strong> {t.resolution_note}</p>}<p className="mt-3 break-all text-xs text-stone-500">Reference: {t.id}</p></article>)}
      </section>
    </div>
  </main>;
}
