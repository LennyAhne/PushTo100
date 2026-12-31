// Treat copied links and complete UUIDs identically, without accepting
// shortened display prefixes or changing the server's one-use policy.
export function invitationCode(value:unknown):string{
  if(typeof value!=="string"||value.length>2048)return ""
  let code=value.trim()
  if(/^https:\/\//i.test(code)){
    try{
      const url=new URL(code)
      if(url.origin!=="https://lennyahne.github.io"||!/^\/PushTo100\/?$/.test(url.pathname))return ""
      code=url.hash
    }catch{return ""}
  }
  if(code.startsWith("#liga="))code=code.slice(6)
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(code)?code.toLowerCase():""
}
