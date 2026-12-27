'use client'
import {ChevronDown,Layers3} from 'lucide-react'
import {spacePath} from '@/lib/pages'
import type {Space} from '@/lib/spaces'

export function SpacePicker({spaces,value='',change}:{spaces:Pick<Space,'id'|'title'>[],value?:string,change?:(id:string)=>void}){
 const selected=spaces.find(s=>s.id===value)
 return <label className="space-picker">
  <Layers3 size={17} aria-hidden="true"/>
  <select value={value} aria-label="Switch research space" title={selected?.title||'All spaces'}
   onChange={event=>change?change(event.target.value):location.assign(spacePath(event.target.value))}>
   <option value="">All spaces</option>
   {value&&!selected&&<option value={value} disabled>Archived space</option>}
   {spaces.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}
  </select>
  <ChevronDown size={16} aria-hidden="true"/>
 </label>
}
