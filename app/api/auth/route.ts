import { NextResponse } from "next/server";
import { auth, db } from "@lib/firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

const DEMO = { email: "test@admin.com", password: "testadmin" };

type Body = {
  email?: string;
  password?: string;
  mode?: "login" | "signup";
  profile?: Record<string, unknown>;
};

async function loadProfile(uid: string) {
  try {
    const snap = await getDoc(doc(db, "farmers", uid));
    if (!snap.exists()) return undefined;
    const d = snap.data() as Record<string, unknown>;
    return {
      name: d.name as string | undefined,
      farmName: d.farmName as string | undefined,
      location: d.location as { latitude?: number; longitude?: number } | undefined,
    };
  } catch {
    return undefined; // profile is optional; never block sign-in on it
  }
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request body" },
      { status: 400 }
    );
  }

  const email = (body.email || "").trim();
  const password = body.password || "";
  const mode = body.mode === "signup" ? "signup" : "login";

  if (!email || !password) {
    return NextResponse.json(
      { success: false, message: "Enter your email and password." },
      { status: 400 }
    );
  }

  try {
    if (email === DEMO.email && password === DEMO.password) {
      return NextResponse.json({
        success: true,
        token: "demo-token",
        demo: true,
        uid: "demo",
        profile: { name: "Demo Farmer", farmName: "Sprout Demo Farm" },
      });
    }

    if (mode === "signup") {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const uid = cred.user.uid;
      if (body.profile) {
        try {
          await setDoc(
            doc(db, "farmers", uid),
            { ...body.profile, farmId: uid, email },
            { merge: true }
          );
        } catch (e) {
          console.warn("Profile save failed", e);
        }
      }
      return NextResponse.json({
        success: true,
        token: await cred.user.getIdToken(),
        uid,
      });
    }

    const cred = await signInWithEmailAndPassword(auth, email, password);
    return NextResponse.json({
      success: true,
      token: await cred.user.getIdToken(),
      uid: cred.user.uid,
      profile: await loadProfile(cred.user.uid),
    });
  } catch (error: unknown) {
    const message =
      (error as { code?: string; message?: string })?.code ||
      (error as { message?: string })?.message ||
      "Authentication failed";
    return NextResponse.json({ success: false, message }, { status: 401 });
  }
}
