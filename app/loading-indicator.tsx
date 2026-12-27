export function Spinner(){
 return <svg className="research-spinner" viewBox="0 0 40 40" width="36" height="36" fill="none" aria-hidden="true">
  <circle cx="20" cy="20" r="15" stroke="currentColor" opacity=".14"/>
  <path d="M5 20a15 15 0 0 1 15-15" stroke="currentColor" strokeLinecap="round"/>
  <circle cx="20" cy="5" r="3.5" fill="currentColor"/>
  <circle cx="20" cy="20" r="3" fill="currentColor" opacity=".55"/>
 </svg>
}

export function LoadingIndicator({label}:{label:string}){
 return <div className="research-loading" role="status"><Spinner/>{label}</div>
}
