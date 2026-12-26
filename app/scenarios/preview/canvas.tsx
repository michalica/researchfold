'use client'
import {useEffect,useState} from 'react'
import {PracticeContext} from '../../practice'
import Relay from '../../relay'
import {findStory} from '../stories'
import {makePractice} from '../runtime'

export default function Canvas({storyId,at}:{storyId:string,at:string}){
 const story=findStory(storyId)
 const [demo]=useState(()=>makePractice(story))
 const [standalone,setStandalone]=useState(false)
 useEffect(()=>{setStandalone(window===window.parent)},[])
 const start=at==='/'||at.startsWith('/?')?at:'/'+story.route
 return <PracticeContext.Provider value={demo}>
  {standalone&&<div className="practice-alone"><b>Mock data only</b><a href={'/scenarios?story='+story.id}>All scenarios</a></div>}
  <Relay initial={story.id==='offline'?null:demo.read()} start={start} signIn="#mock-login" signOut="#mock-logout" googleClient=""/>
 </PracticeContext.Provider>
}
