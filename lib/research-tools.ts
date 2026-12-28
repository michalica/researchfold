export const tools=['CellGemma'] as const
export type ResearchTool=typeof tools[number]
export const cellGemmaUrl='https://huggingface.co/google/cellgemma-e4b'
export function toolList(value:unknown):ResearchTool[]{
 if(value===undefined)return []
 if(!Array.isArray(value)||value.length>tools.length||value.some(t=>!tools.includes(t))||new Set(value).size!==value.length)
  throw Error('Choose a supported research tool.')
 return value
}
export function checkToolUse(required:ResearchTool[]|undefined,used:ResearchTool[]){
 for(const tool of required??[])if(!used.includes(tool))
  throw Error(tool+' is required. Only publish if you used it and disclosed it under Tools used.')
}
