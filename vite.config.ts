import vinext from 'vinext'
import {defineConfig} from 'vite'
import {configureToolEnvironment} from './scripts/tool-environment.mjs'

// Cloudflare builds do not load Sites'
// mock identities or its application connector preview plugin here.
export default defineConfig(async () => {
  configureToolEnvironment(process.cwd())
  const production=process.env.RF_TARGET==='production'
  const name=production?'researchfold-production':'researchfold-staging'
  const {cloudflare}=await import('@cloudflare/vite-plugin')
  return {
    define:{__RF_PRODUCTION__:JSON.stringify(production)},
    server:{host:'127.0.0.1'},
    plugins:[
      vinext(),
      cloudflare({
        viteEnvironment:{name:'rsc',childEnvironments:['ssr']},
        inspectorPort:false,
        config:{
          name,
          main:'./worker/index.ts',
          compatibility_date:'2026-05-15',
          compatibility_flags:['nodejs_compat'],
          workers_dev:false,
          keep_vars:true,
          vars:{
            GOOGLE_CLIENT_ID:production?(process.env.RF_GOOGLE_CLIENT_ID||''):'747567815415-i2g6q11dg075cujb6b26tpbr4078a28s.apps.googleusercontent.com',
            LOGIN_ORIGIN:production?'https://researchfold.com':'https://staging.researchfold.com',
            LOGIN_FROM:'login@send.researchfold.com'
          },
          send_email:[{name:'EMAIL',allowed_sender_addresses:['login@send.researchfold.com']}],
          preview_urls:false,
          d1_databases:[{
            binding:'DB',database_name:name,
            database_id:(production?process.env.RF_PRODUCTION_D1_ID:process.env.RESEARCHFOLD_D1_ID)||'00000000-0000-4000-8000-000000000000',
            migrations_dir:'drizzle'
          }]
        }
      })
    ]
  }
})
