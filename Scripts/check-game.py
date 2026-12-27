import json
from playwright.sync_api import sync_playwright
bundle=json.loads(open('IQ-Play-Box-App/src/gameBundle.ts').read().split(' = ',1)[1].split(' as const')[0])
levels=json.load(open('Games/glow-grid/levels.json'))
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 page=b.new_page(viewport={'width':360,'height':630},offline=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:errors.append(r.url))
 def send(t,i):
  page.evaluate("([type,id])=>document.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({...msgs[0],type,messageId:String(id)})}))",[t,i])
 def boot(saved=None):
  page.goto('about:blank')
  page.evaluate("window.msgs=[];window.ReactNativeWebView={postMessage:x=>msgs.push(JSON.parse(x))}")
  page.set_content(bundle['html'].replace('__CONFIG__',json.dumps(dict(protocol='iqplaybox-game/1',sessionId='abc',gameId='glow-grid',saved=saved))))
  assert page.evaluate("msgs[0].type")=='GAME_READY',errors
  send('HOST_RESUME',1)
 boot()

 page.locator('#board button').first.click()
 saved=page.evaluate('msgs.at(-1).payload')
 boot(saved)
 assert page.locator('#moves').inner_text()=='1 move'
 page.click('#reset')
 send('HOST_PAUSE',2)
 page.evaluate("document.querySelector('#board button').click()")
 assert page.locator('#moves').inner_text()=='0 moves'
 send('HOST_RESUME',3)
 for n,solution in enumerate(levels):
  if n==4: page.set_viewport_size({'width':700,'height':330})
  for i in solution: page.locator('#board button').nth(i).click(timeout=5000)
  state=page.evaluate('msgs.at(-1).payload')
  assert state['bits']==511 and state['level']==n
  if n==2: boot(state)
  page.click('#next',timeout=5000)
 assert page.evaluate('msgs.at(-1).payload.level')==0
 assert not errors,errors
 print('12 levels solved offline, pause, restore, reset, replay passed')
