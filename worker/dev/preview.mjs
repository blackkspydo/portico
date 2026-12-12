// node worker/dev/preview.mjs
// One shared, in-memory dashboard. Visiting /?scenario=... resets it for all tabs.
// fresh connects after 12s. Other fixtures: established (default), pending,
// empty, no-api, trouble (failed service), expiry (short codes), offline,
// busy (first service change returns try-again), limit (service limit reached),
// changes (Cloudflare has not confirmed changes).
// Local UI simulation only. No real keys, signing, tunnels or authentication.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { randomBytes, randomInt } from 'node:crypto'

const now = () => Math.floor(Date.now()/1000)
const id = () => randomBytes(8).toString('hex')
const match = () => [randomInt(1000,10000),randomInt(1000,10000)].join('-')
const certificate = '-----BEGIN CERTIFICATE-----\nPREVIEW\n-----END CERTIFICATE-----'
const sources = [
  ['grafana',3000,'Grafana'], ['jellyfin',8096,'Jellyfin'], ['paperless',8000,'Paperless'],
  ['home',8123,'Home Assistant'], ['photos',2283,'Immich'], ['uptime',3001,'Uptime Kuma'],
].map(([name,port,title],i) => ({name,port,title,scheme:'http',source:i%2?'docker':'port'}))
function machine(name,connection='online',found=[],status='active') {
  return {id:id(),name,fingerprint:id().match(/..../g).join('-'),status,connection,found,
    createdAt:now()-86500,approvedAt:status==='active'?now()-86400:null,
    lastSeenAt:connection==='none'?null:now()-(connection==='online'?10:7450),
    agentVersion:connection==='none'?null:'0.3.0'}
}
function device(name,kind='device',days=0) {
  return {id:id(),name,kind,createdAt:now()-days*86400,expiresAt:now()+(365-days)*86400}
}
function access({access, publicHours}) {
  return {access,publicUntil:access==='public' && publicHours ? now()+publicHours*3600 : null}
}
const restarted = new WeakMap()
function changeAccess(s,settings) {
  if (s.access==='public' && settings.access==='private') {
    s.state='starting'
    restarted.set(s,now())
  }
  return Object.assign(s,access(settings))
}
function service({name,machineId,port,scheme,...settings},state='live') {
  const hostname = name+'.example.com'
  return {id:id(),name,machineId,port,scheme,hostname,url:'https://'+hostname,...access(settings),
    createdAt:now(),state,problem:null}
}
function request(name,seconds,matchCode=match()) {
  return {item:{id:id(),name,matchCode,createdAt:now()},status:'pending',pollToken:id(),expiresAt:now()+seconds}
}
let state, invites, codes, requests, scenario, ttl, connectAt, busy
function reset(mode) {
  scenario = mode
  busy = mode==='busy'
  ttl = mode==='expiry'?12:600
  codes = new Map()
  invites = new Map()
  requests = new Map()
  const pi = machine('living-room-pi','online',sources.slice(0,3))
  const studio = machine('studio-mac','online',sources.slice(3))
  const machines = [pi,studio,machine('nas','offline')]
  const services = [0,3,1,4].map((index,i) => service({...sources[index],
    machineId:machines[i%2].id,access:i===2?'public':'private',publicHours:5}))
  const devices = [device('MacBook Pro','device',12),device('My iPhone','device',8),device('Family tablets','shared',2)]
  state = {me:{email:'alex@example.com'},version:'0.3.0',hostname:'portico.example.com',domain:'example.com',
    apiReady:mode!=='no-api',cleanupPending:0,changesPending:mode==='changes',machines,services,devices}
  connectAt = null
  if (mode==='fresh' || mode==='empty') {
    state.machines = mode==='empty'?[]:[machine('living-room-pi','none')]
    state.services = []
    state.devices = []
    if (mode==='fresh') connectAt = now()+12
  }
  if (mode==='pending') {
    machines.push(machine('office-pi','none',[],'pending'))
    const r = request('Kitchen iPad',ttl)
    requests.set(r.item.id,r)
    state.cleanupPending = 1
  }
  if (mode==='trouble') {
    Object.assign(services[0],{state:'failed',problem:'port-closed'})
    services[1].state = 'starting'
    Object.assign(services[2],{state:'failed',problem:'not-allowed'})
    Object.assign(services[3],{state:'failed',problem:'name-taken'})
    services.push(service({...sources[5],machineId:machines[2].id,access:'private'},'starting'))
  }
  if (mode==='expiry') services[2].publicUntil = now()+ttl
}
reset('established')
function tick() {
  for (const map of [codes,invites,requests]) {
    for (const [key,entry] of map) if (entry.expiresAt<=now()) map.delete(key)
  }
  for (const [code,entry] of codes) {
    if (now()>=entry.autoPairAt) {
      codes.delete(code)
      state.machines.push(machine('office-pi','none',[],'pending'))
    }
  }
  if (connectAt && connectAt<=now()) {
    const m = state.machines[0]
    if (m) Object.assign(m,{connection:'online',found:sources.slice(0,2),agentVersion:state.version})
    connectAt = null
  }
  for (const m of state.machines) if (m.connection==='online') m.lastSeenAt = now()-5
  for (const s of state.services) {
    if (s.publicUntil && s.publicUntil<=now()) changeAccess(s,{access:'private'})
    if (s.state==='starting' && now()-(restarted.get(s)??s.createdAt)>=4 && state.machines.some(m=>m.id===s.machineId && m.connection==='online')) s.state = 'live'
  }
}

const policy = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
const server = createServer(async (req,res) => {
  const send = (body,status=200,type='application/json') => {
    res.writeHead(status,{'content-type':type+'; charset=utf-8','cache-control':'no-store',
      'content-security-policy':policy,'x-content-type-options':'nosniff','referrer-policy':'no-referrer'})
    res.end(type==='application/json'?JSON.stringify(body):body)
  }
  const error = (code='bad-request',status=400)=>send({error:code},status)
  const missing = ()=>error('not-found',404)
  const ok = ()=>send({ok:true})
  const origin = 'http://'+req.headers.host
  const {pathname:path,searchParams} = new URL(req.url,origin)
  const {method} = req
  const post = method==='POST', del = method==='DELETE'
  const [,scope,resource,key,action] = path.split('/')
  try {
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host)) return error('forbidden',403)
    if (method==='GET') {
      if (path==='/' || path==='/join') {
        if (path==='/' && searchParams.has('scenario')) reset(searchParams.get('scenario'))
        const file = path==='/'?'dashboard':'join'
        return send(await readFile(new URL('../src/'+file+'.html',import.meta.url)),200,'text/html')
      }
      if (path==='/assets/enrol.js' || path==='/join/enrol.js') return send(await readFile(new URL('enrol.js',import.meta.url)),200,'text/javascript')
      if (path==='/favicon.ico') return send('',204,'text/plain')
      if (path!=='/api/state') return missing()
      if (scenario==='offline') return error('forbidden',403)
      tick()
      const deviceRequests = [...requests.values()].filter(r=>r.status==='pending').map(r=>r.item)
      return send({...state,now:now(),deviceRequests})
    }
    if (scope==='api' && (req.headers.origin!==origin || req.headers['x-portico-request']!=='1')) return error('forbidden',403)
    if (scope==='join' && (req.headers.origin!==origin || !req.headers['content-type']?.startsWith('application/json'))) return error('forbidden',403)
    if (!state.apiReady) return error('no-api-access',503)
    let raw = ''
    for await (const part of req) raw+=part
    const body = JSON.parse(raw || '{}')
    tick()
    const {name,code,csr,kind} = body
    if (scope==='join' && post) {
      if (path==='/join/requests') {
        if (!name?.trim() || Array.from(name.trim()).length>40 || !csr) return error()
        if ([...requests.values()].filter(r=>r.status==='pending').length>=20) return error('too-many',429)
        if (!invites.delete(code)) return error('bad-code',403)
        const r = request(name,ttl,csr.match(/\d{4}-\d{4}/)?.[0])
        requests.set(r.item.id,r)
        return send({id:r.item.id,pollToken:r.pollToken,matchCode:r.item.matchCode},201)
      }
      const r = requests.get(key)
      if (resource!=='requests' || action!=='poll' || !r || r.pollToken!==body.pollToken) return missing()
      if (r.status!=='approved') return send({status:r.status})
      return send({status:'approved',certificate,services:state.services.map(({name,url})=>({name,url}))})
    }
    if (post && (path==='/api/pairing-codes' || path==='/api/device-invites')) {
      const pairing = resource==='pairing-codes'
      const pool = pairing?codes:invites
      if (pool.size>=5) return error('too-many-codes',429)
      const code = randomBytes(5).toString('hex').toUpperCase().replace(/^(.{5})/,'$1-')
      const expiresAt = now()+ttl
      pool.set(code,{expiresAt,autoPairAt:scenario==='expiry'?Infinity:now()+6})
      return send({code,expiresAt,url:pairing?undefined:origin+'/join#'+code},201)
    }
    if (scope==='agent' && post) {
      if (resource==='pair') {
        if (!codes.delete(code)) return error('bad-code',403)
        const m = machine(name,'none',[],'pending')
        state.machines.push(m)
        return send({machineId:m.id,name,fingerprint:m.fingerprint,status:m.status},201)
      }
      const m = state.machines.find(m=>m.id===req.headers['x-portico-machine'])
      if (!m) return error('unauthorized',401)
      const tunnelId = 'preview-'+m.id
      if (resource==='hello') return send({machineId:m.id,name:m.name,status:m.status,tunnelId})
      if (m.status!=='active') return error('not-approved',403)
      if (resource==='tunnel') return send({tunnelId,accountTag:'preview'})
      if (resource==='sync') {
        Object.assign(m,{connection:'online',found:body.found,lastSeenAt:now(),agentVersion:body.agentVersion})
        const services = state.services.filter(s=>s.machineId===m.id).map(s=>{
          const report = body.serving.find(e=>e.hostname===s.hostname)
          if (report) Object.assign(s,{state:report.ok?'live':'failed',problem:report.problem})
          return {hostname:s.hostname,port:s.port,scheme:s.scheme}
        })
        return send({tunnelId,services})
      }
    }
    if (scope!=='api') return missing()
    const selected = state.machines.find(m=>m.id===(body.machineId||key))
    if (resource==='machines' && selected) {
      if (post && action==='approve') {
        selected.status='active'
        selected.approvedAt=now()
        const dashboard=state
        setTimeout(()=>{ if (state===dashboard) Object.assign(selected,{connection:'online',found:sources.slice(4)}) },6000)
        return ok()
      }
      if (del) {
        state.machines=state.machines.filter(m=>m!==selected)
        state.services=state.services.filter(s=>s.machineId!==selected.id)
        return send({ok:true,cleanupPending:state.cleanupPending})
      }
    }
    if (resource==='services') {
      if (busy) {
        busy=false
        return error('try-again',409)
      }
      const s=state.services.find(s=>s.id===key)
      if (del && s) {
        state.services=state.services.filter(entry=>entry!==s)
        return send({ok:true,pending:state.changesPending})
      }
      if (!post || (key && (!s || action!=='access'))) return missing()
      if (!['private','public'].includes(body.access)) return error()
      if (!state.devices.length && body.access==='private') return error('no-devices',409)
      if (s) return send(changeAccess(s,body))
      if (state.services.length>=60 || scenario==='limit') return error('too-many-services',409)
      if (!selected) return missing()
      if (selected.status!=='active') return error('machine-not-ready',409)
      if (!/^[a-z\d][a-z\d-]{0,39}$/.test(name||'') || name.endsWith('-') ||
        !Number.isInteger(body.port) || body.port<1 || body.port>65535 || !['http','https'].includes(body.scheme)) return error()
      if (name==='portico' || state.services.some(s=>s.name===name)) return error('name-taken',409)
      const created=service(body,'starting')
      state.services.push(created)
      return send(created,201)
    }
    if (resource==='devices') {
      if (del && state.devices.some(d=>d.id===key)) {
        state.devices=state.devices.filter(d=>d.id!==key)
        return send({ok:true,pending:state.changesPending})
      }
      if (post && !key) {
        if (!name?.trim() || Array.from(name.trim()).length>40 || !csr || !['device','shared'].includes(kind)) return error()
        if (state.devices.length>=100) return error('too-many-devices',409)
        const d=device(name,kind)
        state.devices.push(d)
        return send({device:d,certificate},201)
      }
    }
    if (resource==='device-requests') {
      const r=requests.get(key)
      if (!r || r.status!=='pending') return missing()
      if (del) r.status='refused'
      else if (post && action==='approve') {
        if (state.devices.length>=100) return error('too-many-devices',409)
        r.status='approved'
        r.expiresAt=now()+ttl
        state.devices.push(device(r.item.name))
      } else return missing()
      return ok()
    }
    return missing()
  } catch (err) {
    if (!(err instanceof SyntaxError)) console.error(err)
    error()
  }
})
server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>{
  console.log('Portico preview at http://127.0.0.1:'+server.address().port+'/?scenario=fresh')
})
