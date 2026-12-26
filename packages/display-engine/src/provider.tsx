"use client";

import React, { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { SovereignDisplayContextType, SovereignDisplayProfile, SovereignDisplaySyncStatus } from "./types";
import { DEFAULT_DISPLAY_PROFILE, LOCAL_STORAGE_KEY } from "./constants";
import { sanitizeProfile, applyProfileToDom } from "./engine";

const SovereignDisplayContext = createContext<SovereignDisplayContextType | undefined>(undefined);

export const SovereignDisplayProvider = ({
  children,
  initialProfile,
}: {
  children: ReactNode;
  initialProfile?: SovereignDisplayProfile;
}) => {
  const [profile, setProfileState] = useState<SovereignDisplayProfile>(
    initialProfile || DEFAULT_DISPLAY_PROFILE
  );
  const [syncStatus, setSyncStatus] = useState<SovereignDisplaySyncStatus>("local");
  const profileRef = useRef(profile);
  profileRef.current = profile;

  // 1. Hidratación segura desde localStorage (Origin-Bound Cache)
  useEffect(() => {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) {
        const hydrated = sanitizeProfile(JSON.parse(cached));
        profileRef.current = hydrated;
        setProfileState(hydrated);
      } else if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // Fallback al SO para a11y
        setProfileState((prev) => ({ ...prev, reducedMotion: true }));
      }
    } catch (err) {
      console.warn("[SovereignDisplay] Failed to parse local cache, falling back to defaults.", err);
    }
  }, []);

  // 1b. Sincronización asíncrona con el servidor para perfiles autenticados
  useEffect(() => {
    let isMounted = true;
    const fetchServerProfile = async () => {
      try {
        const res = await fetch("/api/v1/user/display-preferences");
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.authenticated && data.profile && isMounted) {
          const serverProfile = sanitizeProfile(data.profile);
          profileRef.current = serverProfile;
          setProfileState(serverProfile);
          setSyncStatus("synced");
        }
      } catch {
        // Fail-safe: keep local preferences when offline.
      }
    };
    fetchServerProfile();
    return () => {
      isMounted = false;
    };
  }, []);

  const setProfile = (updates: Partial<SovereignDisplayProfile>) => {
    const safeCache = sanitizeProfile({ ...profileRef.current, ...updates });
    profileRef.current = safeCache;
    setProfileState(safeCache);

    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(safeCache));
    } catch {
      // Ignore quota or security errors for localStorage
    }

    setSyncStatus("syncing");
    fetch("/api/v1/user/display-preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(safeCache),
    })
      .then((res) => {
        if (res.ok) {
          setSyncStatus("synced");
        } else if (res.status === 401) {
          // No authenticated session: local-only preference, not a false sync.
          setSyncStatus("local");
        } else {
          setSyncStatus("error");
        }
      })
      .catch(() => setSyncStatus("error"));
  };

  const resetToDefaults = () => {
    setProfile(DEFAULT_DISPLAY_PROFILE);
  };

  // 2. Aplicar el profile al DOM de manera segura sin romper React Trees ajenos
  useEffect(() => {
    applyProfileToDom(profile);
  }, [profile]);

  return (
    <SovereignDisplayContext.Provider value={{ profile, setProfile, resetToDefaults, syncStatus }}>
      {children}
    </SovereignDisplayContext.Provider>
  );
};

export const useSovereignDisplay = () => {
  const context = useContext(SovereignDisplayContext);
  if (context === undefined) {
    throw new Error("useSovereignDisplay must be used within a SovereignDisplayProvider");
  }
  return context;
};
