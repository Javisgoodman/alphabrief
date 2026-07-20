'use client';
import { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';

interface Message { role: 'user'|'assistant'; content: string; }
const QUICK = ['이번 주 가장 중요한 경제 지표는?','USD/KRW 환율 전망 분석해줘','WTI 원유 가격 전망은?','NFP가 예상보다 강하면 어떻게 되나요?','FOMC 금리 결정이 한국 주식에 미치는 영향은?'];

function Bubble({msg}:{msg:Message}){
  const u=msg.role==='user';
  return(
    <div style={{display:'flex',justifyContent:u?'flex-end':'flex-start',marginBottom:14}}>
      {!u&&<div style={{width:28,height:28,borderRadius:'50%',background:'var(--accent-soft)',border:'1px solid var(--accent)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,flexShrink:0,marginRight:8,marginTop:2}}>⚡</div>}
      <div style={{maxWidth:'75%',padding:'10px 14px',borderRadius:u?'14px 14px 4px 14px':'14px 14px 14px 4px',background:u?'var(--accent)':'var(--bg-hover)',color:u?'#fff':'var(--text-primary)',fontSize:13,lineHeight:1.75,whiteSpace:'pre-wrap',wordBreak:'break-word'}}>{msg.content}</div>
    </div>
  );
}

export default function ChatView(){
  const [messages,setMessages]=useState<Message[]>([{role:'assistant',content:'안녕하세요! AlphaBrief AI 어시스턴트입니다. 📊\n\n환율, 원유, 경제지표, 기업 분석에 대해 무엇이든 질문해주세요.\n\n⚠️ AI 어시스턴트는 Anthropic API 키가 필요합니다. 키가 없으시면 기업 분석 탭을 이용해주세요 (API 키 불필요).'}]);
  const [input,setInput]=useState('');
  const [loading,setLoading]=useState(false);
  const bottomRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:'smooth'});},[messages]);

  const send=async(text:string)=>{
    if(!text.trim()||loading)return;
    const userMsg:Message={role:'user',content:text};
    const newMsgs=[...messages,userMsg];
    setMessages(newMsgs);setInput('');setLoading(true);
    try{
      const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:newMsgs.map(m=>({role:m.role,content:m.content}))})});
      const json=await res.json();
      setMessages(prev=>[...prev,{role:'assistant',content:json.reply||json.error||'응답을 생성하지 못했습니다.'}]);
    }catch{
      setMessages(prev=>[...prev,{role:'assistant',content:'⚠️ 오류가 발생했습니다. Anthropic API 키가 Vercel 환경변수에 설정되어 있는지 확인해주세요.'}]);
    }
    setLoading(false);
  };

  return(
    <div style={{display:'flex',flexDirection:'column',height:'calc(100vh - 60px)',maxHeight:800}} className="fade-up">
      <div style={{marginBottom:16}}>
        <h1 style={{fontSize:22,fontWeight:700,letterSpacing:'-0.03em'}}>AI 어시스턴트</h1>
        <p style={{color:'var(--text-secondary)',fontSize:13,marginTop:4}}>금융 시장 인사이트를 AI와 대화로 탐색하세요 · Anthropic API 키 필요</p>
      </div>
      <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:16}}>
        {QUICK.map(q=><button key={q} onClick={()=>send(q)} style={{padding:'5px 12px',borderRadius:20,border:'1px solid var(--border)',background:'var(--bg-card)',color:'var(--text-secondary)',fontSize:11,cursor:'pointer',fontFamily:'var(--font-body)',whiteSpace:'nowrap'}}>{q}</button>)}
      </div>
      <div style={{flex:1,overflowY:'auto',background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:12,padding:'20px 16px',marginBottom:12}}>
        {messages.map((m,i)=><Bubble key={i} msg={m}/>)}
        {loading&&<div style={{display:'flex',alignItems:'center',gap:8}}><div style={{width:28,height:28,borderRadius:'50%',background:'var(--accent-soft)',border:'1px solid var(--accent)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:13}}>⚡</div><div style={{display:'flex',gap:4}}>{[0,1,2].map(i=><div key={i} style={{width:6,height:6,borderRadius:'50%',background:'var(--text-muted)',animation:`pulse 1.2s ${i*0.2}s infinite`}}/>)}</div></div>}
        <div ref={bottomRef}/>
      </div>
      <div style={{display:'flex',gap:8}}>
        <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&!e.shiftKey&&(e.preventDefault(),send(input))} placeholder="질문을 입력하세요... (Enter로 전송)" style={{flex:1,padding:'12px 16px',background:'var(--bg-card)',border:'1px solid var(--border-hover)',borderRadius:10,color:'var(--text-primary)',fontSize:13,fontFamily:'var(--font-body)',outline:'none'}}/>
        <button onClick={()=>send(input)} disabled={loading||!input.trim()} style={{width:44,height:44,borderRadius:10,border:'none',background:'var(--accent)',color:'#fff',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',opacity:loading||!input.trim()?0.5:1}}>
          <Send size={16}/>
        </button>
      </div>
      <style>{`@keyframes pulse{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1)}}`}</style>
    </div>
  );
}
