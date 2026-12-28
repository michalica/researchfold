import type {Snapshot} from './model'

export function mergeFeed(previous: Snapshot, page: Snapshot): Snapshot {
  if (previous.scope !== page.scope || previous.admin !== page.admin || !previous.feed || !page.feed)
    throw new Error('Refresh the notebook after switching accounts.')
  const ids = new Set([...previous.feed, ...page.feed])
  const notes = new Map([...previous.items, ...page.items].map(n => [n.id,n]))
  return {...page, recommendations:page.recommendations??previous.recommendations, feed:[...ids], items:[...notes.values()]}
}

export function pageView(params:URLSearchParams){
 const view=params.get('view')||'explore'
 return view==='chains'?'graph':view==='saved'?'explore':view
}

// Share the same read selection between server rendering and client navigation.
// Do not forward search text, draft links or authentication parameters.
export function readKey(params: URLSearchParams) {
  const view=pageView(params)
  const id=params.get('finding')||params.get('write')?.replace(/^m-/,'')
  if(id&&id!=='new')return 'branch='+encodeURIComponent(id)
  if(['spaces','new-space'].includes(view))return 'all'
  const space=params.get('space')||(id==='new'?'ms':'')
  if(!space&&view==='explore'&&!params.get('write')&&!params.get('q')&&
    !params.get('sort')&&!params.get('topic'))return 'feed=1'
  return space?'space='+encodeURIComponent(space):'all'
}

// A changed space keeps the view, never an old finding, draft, graph focus or filter.
export function spacePath(id:string,view='explore',tree=true){
 const params=new URLSearchParams()
 if(view!=='explore')params.set('view',view)
 if(id)params.set('space',id)
 if(view==='graph'&&!tree)params.set('layout','network')
 return params.size?'/?'+params:'/'
}
