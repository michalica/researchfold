import Lab from './lab'
import './lab.css'
export const metadata={title:'Researchfold · Scenarios',robots:{index:false,follow:false}}
export const dynamic='force-dynamic'
type Params=Promise<{story?:string,at?:string,preview?:string}>
export default async function Scenarios({searchParams}:{searchParams:Params}){
 const params=await searchParams
 return <Lab initial={typeof params.story==='string'?params.story:''} at={typeof params.at==='string'?params.at:''}/>
}
