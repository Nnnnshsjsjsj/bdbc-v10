import { HASH_MODE } from './router'

// Same Google Apps Script web app as bdbc-v9, same request shape:
// POST, no-cors, text/plain body holding JSON with a formType field.
const ENDPOINT = import.meta.env.VITE_FORM_ENDPOINT

// The preview build runs in a sandbox that cannot reach Google, and must never
// create real rows in the Sheet.
export const CAN_SUBMIT = !HASH_MODE && !!ENDPOINT

// Chair applications go to their own Apps Script and their own Sheet
// (apps-script/chair-applications.gs), so the delegate pipeline is untouched.
const CHAIR_ENDPOINT = import.meta.env.VITE_CHAIR_ENDPOINT
export const CAN_SUBMIT_CHAIR = !HASH_MODE && !!CHAIR_ENDPOINT

export async function postForm(payload) {
  const chair = payload.formType === 'chair'
  if (chair ? !CAN_SUBMIT_CHAIR : !CAN_SUBMIT) throw new Error(HASH_MODE ? 'preview' : 'offline')
  await fetch(chair ? CHAIR_ENDPOINT : ENDPOINT, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(payload),
  })
}
