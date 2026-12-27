import {db,loginConfig} from '@/lib/server'
import {webLogin} from '@/lib/web-login'
import {monitored} from '@/lib/operations'

export const dynamic='force-dynamic'
export const POST=monitored('login',async req=>webLogin(req,db(),loginConfig(),false))
