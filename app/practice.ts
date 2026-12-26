'use client'
import {createContext,useContext} from 'react'
import type {Note,Snapshot} from '@/lib/model'

type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
export type Practice={
  story:string
  storage:Store
  initialBookmarks:string[]
  read:()=>Snapshot
  setMember:(member:boolean)=>Snapshot
  change:(request:unknown)=>{id:string}
  sample:(parent:Note|null,selected?:string[])=>string
  sampleSource:string
  link:(path:string)=>string
  download:(search:URLSearchParams)=>void
  observe:(data:Snapshot,path:string)=>void
}
export const PracticeContext=createContext<Practice|null>(null)
export const usePractice=()=>useContext(PracticeContext)
const browser:Store={
 getItem:key=>sessionStorage.getItem(key),
 setItem:(key,value)=>sessionStorage.setItem(key,value),
 removeItem:key=>sessionStorage.removeItem(key)
}
export const useDraftStore=()=>usePractice()?.storage??browser
