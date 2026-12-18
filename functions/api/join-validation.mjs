export function validateJoinFields(fields) {
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) return { error: "Could not read the form." };
  const allowed = new Set(["email", "contactConsent", "website"]);
  if (Object.keys(fields).some(key => !allowed.has(key))) return { error: "Unexpected form field." };
  const raw = typeof fields.email === "string" ? fields.email : "";
  const email = raw.trim();
  if (/[\u0000-\u001f\u007f]/.test(email) || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Please enter a valid email address." };
  if (fields.contactConsent !== "yes") return { error: "Please confirm that we may reply to you." };
  return { clean: { email } };
}
