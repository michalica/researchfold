import Canvas from './canvas'
import './preview.css'
export const metadata={title:'Researchfold · Practice preview',robots:{index:false,follow:false}}
export const dynamic='force-dynamic'
export default async function Preview({searchParams}:{searchParams:Promise<{story?:string,at?:string}>}){
 const {story,at}=await searchParams
 return <Canvas storyId={typeof story==='string'?story:''} at={typeof at==='string'?at:''}/>
}
