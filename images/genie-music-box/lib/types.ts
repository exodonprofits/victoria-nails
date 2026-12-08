export type Mode = 'create'|'change'|'improve';
export type ChangeType = 'parody'|'remix';
export type Provider = 'Suno'|'Udio'|'Generic';
export type MelodyPolicy = 'new'|'keep';
export type SongKit = {title:string;lyrics:string;style:string;voice:string;notes:string[];mode:Mode;provider:Provider;created_at:string};
export type Variation = {id:string;label:string;kit:SongKit};
