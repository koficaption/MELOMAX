const FRIENDLY_DEFAULT = "Something went wrong. Please try again.";

const MESSAGE_MAP: Record<string, string> = {
  "Invalid login credentials": "Incorrect email or password. Please try again.",
  "Email not confirmed": "Please confirm your email address before signing in.",
  "User already registered": "An account with this email already exists.",
  "Password should be at least 6 characters":
    "Password must be at least 8 characters long.",
};

export function toUserMessage(error: unknown, fallback = FRIENDLY_DEFAULT) {
  if (!error) return fallback;
  const raw =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : typeof error === "object" && error && "message" in error
          ? String((error as { message: unknown }).message)
          : "";

  if (!raw) return fallback;

  for (const [needle, friendly] of Object.entries(MESSAGE_MAP)) {
    if (raw.toLowerCase().includes(needle.toLowerCase())) return friendly;
  }

  if (/duplicate key|unique constraint/i.test(raw)) {
    return "This record already exists.";
  }
  if (/foreign key|violates foreign key/i.test(raw)) {
    return "This item is still in use and cannot be deleted.";
  }
  if (/row-level security|permission denied|not authorized/i.test(raw)) {
    return "You do not have permission to perform this action.";
  }
  if (/jwt|invalid claim|auth session missing/i.test(raw)) {
    return "Your session has expired. Please sign in again.";
  }

  if (/postgres|sqlstate|pgrst|stack/i.test(raw)) {
    return fallback;
  }

  return raw.length > 140 ? fallback : raw;
}
