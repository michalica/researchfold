import vinext from 'vinext'
import {defineConfig} from 'vite'
import {configureToolEnvironment} from './scripts/tool-environment.mjs'

// This branch is a private staging Worker. Do not load Sites'
// mock identities or its application connector preview plugin here.
export default defineConfig(async () => {
  configureToolEnvironment(process.cwd())
  const {cloudflare}=await import('@cloudflare/vite-plugin')
  return {
    server:{host:'127.0.0.1'},
    plugins:[
      vinext(),
      cloudflare({
        viteEnvironment:{name:'rsc',childEnvironments:['ssr']},
        inspectorPort:false,
        config:{
          name:'researchfold-staging',
          main:'./worker/index.ts',
          compatibility_date:'2026-05-15',
          compatibility_flags:['nodejs_compat'],
          workers_dev:false,
          keep_vars:true,
          vars:{
            GOOGLE_CLIENT_ID:'747567815415-i2g6q11dg075cujb6b26tpbr4078a28s.apps.googleusercontent.com',
            LOGIN_ORIGIN:'https://staging.researchfold.com',
            LOGIN_FROM:'login@send.researchfold.com'
          },
          send_email:[{name:'EMAIL',allowed_sender_addresses:['login@send.researchfold.com']}],
          preview_urls:false,
          d1_databases:[{
            binding:'DB',database_name:'researchfold-staging',
            database_id:process.env.RESEARCHFOLD_D1_ID||'00000000-0000-4000-8000-000000000000',
            migrations_dir:'drizzle'
          }]
        }
      })
    ]
  }
})
