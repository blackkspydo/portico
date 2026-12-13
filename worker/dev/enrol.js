// Preview-only stand-in. The downloads contain plain text, never a real key.
window.PorticoEnrol = {
  platform() {
    const ua = navigator.userAgent
    if (/Macintosh/.test(ua) && navigator.maxTouchPoints>1) return 'ios'
    for (const [pattern,platform] of [[/iPhone|iPad/,'ios'],[/Android/,'android'],[/Mac/,'mac'],[/Windows/,'windows'],[/Linux/,'linux']]) {
      if (pattern.test(ua)) return platform
    }
    return 'other'
  },
  suggestName() {
    return {ios:'iPhone',android:'Android phone',mac:'Mac',windows:'Windows PC',linux:'Linux PC',other:'My device'}[this.platform()]
  },
  async begin(name,{shared=false}={}) {
    await new Promise(resolve=>setTimeout(resolve,650))
    const matchCode=String(Math.floor(10000000+Math.random()*90000000)).replace(/^(....)/,'$1-')
    const ios=!shared && this.platform()==='ios'
    return {
      matchCode,csr:'preview request '+matchCode,
      async finish() {
        return {
          blob:new Blob(['Portico preview only. No certificate.'],{type:'application/octet-stream'}),
          filename:'portico-preview.'+(ios?'mobileconfig':'p12'), password:ios?'':'pine-7625-wren',
          steps:shared?['This preview file cannot be installed. In Portico, copy the .p12 file to each device.',
            'On each device, open the file and enter the password above.']:
            ['This preview file cannot be installed. In Portico, open the downloaded file.',
              ios?'Go to Settings and tap Profile Downloaded.':'Follow the prompts to install the certificate.',
              ios?'Tap Install and enter your device passcode.':'Paste the password when asked.']
        }
      }
    }
  },
  qrSvg() {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="white"/><path d="M15 15h46v46H15zM119 15h46v46h-46zM15 119h46v46H15zM132 119v43h30v-22" fill="none" stroke="#25282b" stroke-width="8"/><text x="90" y="95" font-family="sans-serif" font-size="14" text-anchor="middle">Preview · use link</text></svg>'
  }
}
