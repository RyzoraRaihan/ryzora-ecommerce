"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type NotificationRow = {
  id: string;
  event_id: string;
  severity: "high" | "medium";
};

export default function AdminSecurityNotificationBell({
  initialCount,
  countUnavailable,
}: {
  initialCount: number;
  countUnavailable: boolean;
}) {
  const [count, setCount] = useState(initialCount);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => setCount(initialCount), [initialCount]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("admin-financial-security-live")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "financial_security_notifications",
        },
        (payload) => {
          const notification = payload.new as NotificationRow;
          setCount((current) => current + 1);

          if (notification.severity === "high" && soundEnabled) {
            try {
              const context = audioContextRef.current;
              if (!context || context.state !== "running") return;
              const oscillator = context.createOscillator();
              const gain = context.createGain();
              oscillator.type = "sine";
              oscillator.frequency.setValueAtTime(880, context.currentTime);
              oscillator.frequency.setValueAtTime(660, context.currentTime + 0.14);
              gain.gain.setValueAtTime(0.0001, context.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.02);
              gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.34);
              oscillator.connect(gain);
              gain.connect(context.destination);
              oscillator.start();
              oscillator.stop(context.currentTime + 0.36);
            } catch {
              // Browser audio may be unavailable; notifications still arrive.
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "financial_security_event_acknowledgements",
        },
        () => setCount((current) => Math.max(0, current - 1))
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [soundEnabled]);

  useEffect(() => () => {
    if (audioContextRef.current) void audioContextRef.current.close();
  }, []);

  const toggleSound = async () => {
    if (soundEnabled) {
      setSoundEnabled(false);
      return;
    }
    try {
      const AudioContextClass = window.AudioContext;
      if (!AudioContextClass) return;
      if (!audioContextRef.current || audioContextRef.current.state === "closed") {
        audioContextRef.current = new AudioContextClass();
      }
      await audioContextRef.current.resume();
      setSoundEnabled(audioContextRef.current.state === "running");
    } catch {
      setSoundEnabled(false);
    }
  };

  return (
    <div className="admin-notification-tools">
      <Link
        className="admin-notification-bell"
        href="/admin/financial-security#security-notifications"
        aria-label={countUnavailable ? "Security notifications count unavailable" : `${count} unacknowledged security notifications`}
        title={realtimeConnected ? "Live financial security notifications" : "Financial security notifications"}
      >
        <span aria-hidden="true">🔔</span>
        {countUnavailable ? <b aria-live="polite" aria-atomic="true">!</b> : count > 0 ? <b aria-live="polite" aria-atomic="true">{count > 99 ? "99+" : count}</b> : null}
      </Link>
      <button
        type="button"
        className={soundEnabled ? "admin-alert-sound is-enabled" : "admin-alert-sound"}
        onClick={() => void toggleSound()}
        aria-pressed={soundEnabled}
        title={soundEnabled ? "Mute critical alert sound" : "Enable critical alert sound"}
        aria-label={soundEnabled ? "Mute critical alert sound" : "Enable critical alert sound"}
      >
        {soundEnabled ? "Sound on" : "Sound off"}
      </button>
      <span className="admin-realtime-status" role="status" aria-live="polite" aria-label={realtimeConnected ? "Live updates connected" : "Live updates connecting"}>
        <i className={realtimeConnected ? "is-connected" : ""} />
      </span>
    </div>
  );
}
