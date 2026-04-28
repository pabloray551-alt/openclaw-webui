"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Props {
  initial: { gatewayUrl: string; model: string; hasToken: boolean };
  defaultGatewayUrl: string;
}

export function SettingsForm({ initial, defaultGatewayUrl }: Props) {
  const [gatewayUrl, setGatewayUrl] = useState(initial.gatewayUrl);
  const [model, setModel] = useState(initial.model);
  const [token, setToken] = useState("");
  const [clearToken, setClearToken] = useState(false);
  const [hasToken, setHasToken] = useState(initial.hasToken);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<
    { kind: "ok" | "err"; message: string } | null
  >(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);

    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gatewayUrl: gatewayUrl.trim(),
        model: model.trim(),
        token: token.length ? token : undefined,
        clearToken: clearToken || undefined,
      }),
    });

    setSaving(false);
    if (res.ok) {
      setStatus({ kind: "ok", message: "Saved." });
      if (token.length) setHasToken(true);
      if (clearToken) setHasToken(false);
      setToken("");
      setClearToken(false);
    } else {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus({
        kind: "err",
        message: body.error ?? `Save failed (${res.status})`,
      });
    }
  };

  return (
    <form className="space-y-6" onSubmit={onSubmit}>
      <Field label="Gateway URL" htmlFor="gatewayUrl" hint="e.g. https://gateway.example.com">
        <Input
          id="gatewayUrl"
          type="url"
          placeholder={defaultGatewayUrl || "https://gateway.example.com"}
          value={gatewayUrl}
          onChange={(e) => setGatewayUrl(e.target.value)}
          required
        />
      </Field>

      <Field
        label="Model"
        htmlFor="model"
        hint="Optional. Passed through to the Gateway (e.g. gpt-4o, claude-3-5-sonnet)."
      >
        <Input
          id="model"
          placeholder="default"
          value={model}
          onChange={(e) => setModel(e.target.value)}
        />
      </Field>

      <Field
        label="Gateway token"
        htmlFor="token"
        hint={
          hasToken
            ? "A token is currently saved. Leave blank to keep it, or enter a new one to replace it."
            : "Optional bearer token sent as `Authorization: Bearer <token>`."
        }
      >
        <Input
          id="token"
          type="password"
          placeholder={hasToken ? "••••••••" : ""}
          value={token}
          onChange={(e) => setToken(e.target.value)}
          autoComplete="off"
        />
        {hasToken ? (
          <label className="mt-2 inline-flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={clearToken}
              onChange={(e) => setClearToken(e.target.checked)}
            />
            Remove saved token
          </label>
        ) : null}
      </Field>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
        {status ? (
          <span
            className={
              status.kind === "ok" ? "text-sm text-accent" : "text-sm text-danger"
            }
          >
            {status.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1 block text-sm font-medium text-foreground"
      >
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
