// Web3Forms emails every message to Madhav. The form's access_key in index.html is public by design:
// it can only send to that one inbox. Override the address via VITE_FORM_ENDPOINT (see .env.example).
export const FORM_ENDPOINT =
  import.meta.env?.VITE_FORM_ENDPOINT || 'https://api.web3forms.com/submit';
