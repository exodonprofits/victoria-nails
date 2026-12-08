import { NextRequest,NextResponse } from 'next/server';
import type {Mode,Provider} from '../../../lib/types';
export const runtime='nodejs';
const MAX=12000;
function str(v:unknown,max=MAX){return typeof v==='string'?v.trim().slice(0,max):''}
function err(msg:string,status=400){return NextResponse.json({error:msg},{status})}
export async function POST(req:NextRequest){
  if(!process.env.OPENAI_API_KEY)return err('AI is not configured. Set OPENAI_API_KEY on the server.',503);
  let body:Record<string,unknown>;
  try{body=await req.json()}catch{return err('Invalid JSON')}
  const mode=body.mode as Mode, provider=(body.provider||'Suno') as Provider;
  if(!['create','change','improve'].includes(mode))return err('Invalid mode');
  if(!['Suno','Udio','Generic'].includes(provider))return err('Invalid provider');
  const idea=str(body.idea,2500), masterLyrics=str(body.masterLyrics,MAX), draft=str(body.draft,MAX);
  const reference=str(body.reference,1200), voice=str(body.voice,200), genre=str(body.genre,100), changeType=str(body.changeType,50);
  const melody=str(body.melody,20), permission=body.permission===true;
  if(!idea&&!masterLyrics&&!draft)return err('Describe your request or provide lyrics.');
  if(mode==='change'&&changeType==='remix'&&!masterLyrics)return err('Paste your approved master lyrics first.');
  if(mode==='change'&&melody==='keep'&&!permission)return err('For melody preservation, confirm you have appropriate rights to the reference composition/recording.');
  const system=`You are Genie Music Box, a bilingual songwriting assistant. Return ONLY one JSON object with keys title,lyrics,style,voice,notes (array of 1-4 short strings). Never claim to have heard or analyzed URL/media references; link text is only metadata. Write original song lyrics, natural and singable; obey requested language/dialect. For stylistic inspiration, do not reproduce copyrighted lyrics or melodies. For 'parody' with retained melody, offer an alignment worksheet/conditional draft only if no musical phrase map is supplied; be explicit note-for-note fit is unverified. For 'remix', lyrics must be IDENTICAL character-for-character to the masterLyrics; change only style, voice, notes. For 'improve', revise minimally and only as directed; lyrics from draft when provided. The external provider cannot be controlled or guaranteed. Give provider-oriented style text without promising direct integration. Don't embed copyright lyrics from a reference URL.`;
  const user={mode,provider,idea,masterLyrics,draft,reference,voice,genre,changeType,melody,permission,referenceAudioAnalyzed:false};
  try{
    const response=await fetch('https://api.openai.com/v1/chat/completions',{
      method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${process.env.OPENAI_API_KEY}`},
      body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',temperature:0.7,response_format:{type:'json_object'},messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(user)}]})
    });
    if(!response.ok){return err(`AI service returned ${response.status}. Check server model/key configuration.`,502)}
    const data=await response.json();const content=data?.choices?.[0]?.message?.content;
    const parsed=JSON.parse(content||'{}');
    if(typeof parsed.title!=='string'||typeof parsed.lyrics!=='string'||typeof parsed.style!=='string')return err('AI returned an incomplete song kit.',502);
    const notes=Array.isArray(parsed.notes)?parsed.notes.filter((n:unknown)=>typeof n==='string').slice(0,4):[];
    // Enforce immutable master lyrics after the model response, not just via prompting.
    const lyrics=mode==='change'&&changeType==='remix'?masterLyrics:parsed.lyrics.slice(0,18000);
    return NextResponse.json({title:parsed.title.slice(0,120),lyrics,style:parsed.style.slice(0,4000),voice:str(parsed.voice,300),notes,mode,provider,created_at:new Date().toISOString()},{headers:{'Cache-Control':'no-store'}});
  }catch{return err('Could not process AI output. Please retry.',502)}
}
