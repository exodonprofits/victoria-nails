import {createClient,SupabaseClient} from '@supabase/supabase-js';
let client:SupabaseClient|null=null;
export function supabase(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return null;
 if(!client)client=createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true}});
 return client;
}
