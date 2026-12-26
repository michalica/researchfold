import {plans,suggested,type Size} from '@/lib/workload'

export function SizeTag({size}:{size?:Size}){
 if(!size)return null
 const hint='Size '+size+' · '+plans[size].task+'. Suggested AI setup · '+suggested(size)
 return <span className="work-size" role="img" aria-label={hint} title={hint}>{size}</span>
}
