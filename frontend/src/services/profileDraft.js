// Signup details held in sessionStorage between the form and the verification page.
const KEY = "dp_profile_draft";

export function saveDraft(draft) {
  sessionStorage.setItem(KEY, JSON.stringify(draft));
}

export function loadDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) ?? null;
  } catch {
    return null;
  }
}

// The password lives only in memory (never in storage) and is lost on page reload.
let password = "";
export const setDraftPassword = (p) => { password = p; };
export const getDraftPassword = () => password;

// Google sign-up: the signed token proving the email, also kept only in memory.
let googleCredential = "";
export const setDraftGoogle = (c) => { googleCredential = c; };
export const getDraftGoogle = () => googleCredential;

export function clearDraft() {
  sessionStorage.removeItem(KEY);
  password = "";
  googleCredential = "";
}
