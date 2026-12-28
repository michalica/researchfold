// Both Vite and Wrangler replace this flag when building the production release.
// Standalone tests and local development continue to use staging.
export const appName=typeof __RF_PRODUCTION__!=='undefined'&&__RF_PRODUCTION__?'Researchfold':'Researchfold Staging'
export const site=typeof __RF_PRODUCTION__!=='undefined'&&__RF_PRODUCTION__?'https://researchfold.com':'https://staging.researchfold.com'
export const issuer=typeof __RF_PRODUCTION__!=='undefined'&&__RF_PRODUCTION__?'https://mcp.researchfold.com':'https://mcp-staging.researchfold.com'
export const resource=issuer+'/mcp'
