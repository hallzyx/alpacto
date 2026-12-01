"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { DropdownMenuItem } from "~~/components/ui/dropdown-menu";
import { apiFetch } from "~~/lib/api";

/** "Connect Telegram" entry; hidden unless the API has notifications configured. */
export function TelegramMenuItem() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ enabled: boolean }>("/notifications/telegram")
      .then(res => {
        if (!cancelled) setEnabled(res.enabled);
      })
      .catch(() => {
        /* optional feature: stay hidden */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const connect = async () => {
    // Open the tab during the click so popup blockers allow it.
    const tab = window.open("", "_blank");
    try {
      const { url } = await apiFetch<{ url: string }>("/notifications/telegram/link", { method: "POST", body: {} });
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      tab?.close();
      window.alert(err instanceof Error ? err.message : "No se pudo conectar Telegram");
    }
  };

  if (!enabled) return null;

  return (
    <DropdownMenuItem onSelect={() => void connect()}>
      <Send />
      Conectar Telegram
    </DropdownMenuItem>
  );
}
