const messages:Record<string,string>={
  EMAIL_EXISTS:"Zu dieser E-Mail besteht bereits ein Konto. Verwende dein bisheriges Passwort.",
  INVALID_EMAIL:"Bitte überprüfe die Schreibweise deiner E-Mail-Adresse.",
  MISSING_EMAIL:"Bitte gib deine E-Mail-Adresse ein.",
  MISSING_PASSWORD:"Bitte gib ein Passwort ein.",
  INVALID_LOGIN_CREDENTIALS:"E-Mail oder Passwort stimmen nicht. Verwende dein bisheriges Passwort oder setze es zurück.",
  INVALID_PASSWORD:"E-Mail oder Passwort stimmen nicht. Verwende dein bisheriges Passwort oder setze es zurück.",
  EMAIL_NOT_FOUND:"E-Mail oder Passwort stimmen nicht. Überprüfe deine Eingaben.",
  WEAK_PASSWORD:"Das Passwort ist zu schwach. Verwende mindestens acht Zeichen.",
  PASSWORD_DOES_NOT_MEET_REQUIREMENTS:"Das Passwort erfüllt die Anforderungen nicht. Wähle ein stärkeres Passwort mit Groß- und Kleinbuchstaben, Zahlen und Sonderzeichen.",
  USER_DISABLED:"Dieses Konto wurde gesperrt.",
  TOO_MANY_ATTEMPTS_TRY_LATER:"Zu viele Versuche. Bitte warte etwas, bevor du es erneut versuchst.",
  OPERATION_NOT_ALLOWED:"Die Anmeldung ist momentan nicht verfügbar.",
  QUOTA_EXCEEDED:"Anmeldung vorübergehend nicht verfügbar. Bitte versuche es später erneut.",
  NETWORK_REQUEST_FAILED:"Keine Verbindung. Bitte versuche es erneut."
}
export class LeagueAuthError extends Error{
  readonly code:string
  constructor(providerMessage:unknown){
    const code=typeof providerMessage==="string"?providerMessage.split(/[:\s]/)[0]:""
    super(messages[code]||"Anmeldung momentan nicht möglich. Bitte versuche es erneut.")
    this.code=code
  }
}
type Account={idToken:string,localId:string,refreshToken:string}
export async function registerOrSignIn(auth:(method:string,body:object)=>Promise<Account>,email:string,password:string,join:boolean){
 const credentials={email,password,returnSecureToken:true}
 if(join){
   try{return await auth("signUp",credentials)}catch(error){
     // Only an already registered email can be retried as a login.
     if(!(error instanceof LeagueAuthError)||error.code!=="EMAIL_EXISTS")throw error
   }
 }
 return auth("signInWithPassword",credentials)
}
