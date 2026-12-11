"use client";
// Auth state lives in a single provider so every component sees the same user.
export { useAuthContext as useAuth } from "@/contexts/AuthContext";
export type { AuthUser, AuthResponse } from "@/contexts/AuthContext";
