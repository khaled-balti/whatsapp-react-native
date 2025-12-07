// Config.js
import app from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/database";
import { createClient } from "@supabase/supabase-js";

const firebaseConfig = {
  apiKey: "AIzaSyD-w8SiGdEJphj59asJbFousxBC7ieQtHg",
  databaseURL: "https://whatsapp-45f82-default-rtdb.firebaseio.com/",
  authDomain: "whatsapp-45f82.firebaseapp.com",
  projectId: "whatsapp-45f82",
  storageBucket: "whatsapp-45f82.firebasestorage.app",
  messagingSenderId: "117775551454",
  appId: "1:117775551454:web:00c8c40986491eb0992b4f",
  measurementId: "G-0VJJPSSZEJ",
};

// Avoid re‑initializing in Expo fast refresh
const firebase = app.apps.length ? app.app() : app.initializeApp(firebaseConfig);

firebase.auth();
firebase.database();

const supabaseUrl = "https://mxszeajtonwxfzlvwarb.supabase.co";
const supabaseAnonKey = "sb_publishable_G9apLfY6UewnWGhK9gZmBw_liICvAqq";

const supabase = createClient(supabaseUrl, supabaseAnonKey);

export { supabase };
export default firebase;
