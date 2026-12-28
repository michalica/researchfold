import {cellGemmaUrl,type ResearchTool} from '@/lib/research-tools'

export function RequireCellGemma({value,onChange}:{value?:ResearchTool[],onChange:(tools:ResearchTool[])=>void}){
 return <label className="tool-choice">
  <input type="checkbox" checked={!!value?.includes('CellGemma')} onChange={e=>onChange(e.target.checked?['CellGemma']:[])}/>
  <span>Require CellGemma<small>Anyone answering this question must use CellGemma and report it.</small></span>
 </label>
}

export function RequiredBadge({tools}:{tools?:ResearchTool[]}){
 return tools?.includes('CellGemma')?<span className="tool-required">CellGemma required</span>:null
}

export function CellGemmaLink(){
 return <a className="textbtn" href={cellGemmaUrl} target="_blank" rel="noopener noreferrer">CellGemma on Hugging Face</a>
}

export function ToolDisclosure({tools}:{tools?:ResearchTool[]}){
 return tools?.includes('CellGemma')?<small className="tool-disclosure">CellGemma used · Self-reported. Model predictions are not experimental results.</small>:null
}
