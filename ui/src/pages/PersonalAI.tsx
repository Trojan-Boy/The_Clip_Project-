import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Eye, KeyRound, Monitor, MousePointer2, Play, ShieldCheck } from "lucide-react";
import type { PersonalOperatorAdapterType } from "@paperclipai/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { companiesApi } from "@/api/companies";
import { personalOperatorApi } from "@/api/personalOperator";
import { queryKeys } from "@/lib/queryKeys";
import { useCompany } from "@/context/CompanyContext";
import { authApi } from "@/api/auth";
import { healthApi } from "@/api/health";
import { resolvePersonalOperatorCompany, canQueuePersonalOperatorRecord } from "@/lib/personal-operator-readiness";

const adapterOptions: Array<{ value: PersonalOperatorAdapterType; label: string }> = [
  { value: "hermes_local", label: "Hermes" },
  { value: "openclaw_gateway", label: "OpenClaw" },
  { value: "openrouter", label: "OpenRouter" },
  { value: "ollama", label: "Ollama" },
];

function boolPatch(checked: boolean | "indeterminate") {
  return checked === true;
}

export function PersonalAI() {
  const queryClient = useQueryClient();
  const { selectedCompanyId } = useCompany();
  const [explicitCompanyId, setExplicitCompanyId] = useState("");
  useEffect(() => setExplicitCompanyId(""), [selectedCompanyId]);
  const sessionQuery = useQuery({ queryKey: queryKeys.auth.session, queryFn: authApi.getSession });
  const healthQuery = useQuery({ queryKey: queryKeys.health, queryFn: healthApi.get });
  const [daemonBaseUrl, setDaemonBaseUrl] = useState("http://127.0.0.1:3177");
  const [prompt, setPrompt] = useState("");

  const profileQuery = useQuery({
    queryKey: queryKeys.personalOperator.profile,
    queryFn: personalOperatorApi.profile,
  });
  const permissionsQuery = useQuery({
    queryKey: queryKeys.personalOperator.permissions,
    queryFn: personalOperatorApi.permissions,
  });
  const companiesQuery = useQuery({
    queryKey: queryKeys.companies.all,
    queryFn: companiesApi.list,
  });
  const runsQuery = useQuery({
    queryKey: queryKeys.personalOperator.runs,
    queryFn: personalOperatorApi.runs,
  });

  const permissionsByCompany = useMemo(
    () => new Map((permissionsQuery.data ?? []).map((permission) => [permission.companyId, permission])),
    [permissionsQuery.data],
  );

  const companyId = resolvePersonalOperatorCompany(companiesQuery.data, explicitCompanyId, selectedCompanyId);
  const storageAvailable = profileQuery.isSuccess && permissionsQuery.isSuccess && runsQuery.isSuccess;
  const updateProfile = useMutation({
    mutationFn: personalOperatorApi.updateProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.personalOperator.profile }),
  });

  const updatePermission = useMutation({
    mutationFn: ({ companyId, patch }: { companyId: string; patch: Parameters<typeof personalOperatorApi.updatePermission>[1] }) =>
      personalOperatorApi.updatePermission(companyId, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.personalOperator.permissions }),
  });

  const daemonHealth = useMutation({
    mutationFn: () => personalOperatorApi.daemonHealth(daemonBaseUrl),
  });

  const createRun = useMutation({
    mutationFn: () =>
      personalOperatorApi.createRun({
        companyId,
        prompt,
      }),
    onSuccess: () => {
      setPrompt("");
      queryClient.invalidateQueries({ queryKey: queryKeys.personalOperator.runs });
    },
  });

  const profile = profileQuery.data;
  const enabled = profile?.enabled ?? false;
  const localDemo = useMutation({
    mutationFn: personalOperatorApi.runLocalDemo,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.personalOperator.runs }),
  });
  const ollamaReadiness = useMutation({ mutationFn: personalOperatorApi.inspectLocalOllamaDemo });
  const ollamaDemo = useMutation({
    mutationFn: personalOperatorApi.runLocalOllamaDemo,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.personalOperator.runs }),
  });
  const canQueue = canQueuePersonalOperatorRecord({
    enabled, companyId,
    readAllowed: permissionsByCompany.get(companyId)?.readEnabled === true,
    prompt, storageAvailable,
  });
  const boardSession = sessionQuery.data;
  const localTrusted = healthQuery.data?.deploymentMode === "local_trusted";

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal">Personal AI</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Personal operator settings, run records and a real deterministic local diagnostic. Model-backed and desktop execution are not wired to this queue.
          </p>
        </div>
        <Badge variant={enabled ? "default" : "secondary"}>{profileQuery.isError ? "Storage unavailable" : profileQuery.isLoading ? "Checking" : enabled ? "Preference enabled" : "Disabled"}</Badge>
      </div>

      <Card className="rounded-lg">
        <CardHeader>
          <CardTitle className="text-base">Login & readiness</CardTitle>
          <CardDescription>Board authentication is separate from model-provider and daemon authentication.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{sessionQuery.isLoading ? "Checking board session" : boardSession ? localTrusted ? "Local trusted board session" : "Board session active" : "Board session unavailable"}</Badge>
            <Badge variant="secondary">Model login not verified</Badge>
            <Badge variant="secondary">Operator executor not implemented</Badge>
          </div>
          <p className="text-muted-foreground">{localTrusted ? "This local board does not require a second Personal AI login." : "Use the board's normal sign-in flow if required."} Selecting a reasoning adapter saves a preference; it does not sign in to a provider or connect a model. No provider login is attempted here.</p>
          {(profileQuery.isError || permissionsQuery.isError || runsQuery.isError) && (
            <p role="alert" className="rounded-md border border-destructive/40 p-3 text-destructive">Personal AI storage/API could not load. Check database migration and backend readiness. Settings and run creation are unavailable until the required storage is ready.</p>
          )}
          <div className="rounded-md border border-border p-3 space-y-2">
            <h3 className="font-medium">Safe local diagnostic demo</h3>
            <p className="text-muted-foreground">Runs a fixed synthetic text fixture on the server and immediately saves its real result in your Personal AI run history. No AI model, private data, company task, browser, daemon or external service is used.</p>
            <Button size="sm" onClick={() => localDemo.mutate()} disabled={!storageAvailable || !boardSession || localDemo.isPending}>{localDemo.isPending ? "Running local demo..." : "Run local diagnostic demo"}</Button>
            {localDemo.data && <p role="status" className="text-sm">{localDemo.data.summary ?? "Demo result saved."}</p>}
            {localDemo.error && <p role="alert" className="text-destructive">Local demo failed: {localDemo.error instanceof Error ? localDemo.error.message : "Unknown error"}</p>}
          </div>
          <div className="rounded-md border border-border p-3 space-y-2">
            <h3 className="font-medium">Optional local Ollama text demo</h3>
            <p className="text-muted-foreground">Checks only installed qwen3-vl:2b at the fixed loopback server. If ready, an explicit run sends a fixed synthetic phrase, no tools/images or external data, with bounded output and time. No service is started, no model downloaded and no paid fallback exists.</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => ollamaReadiness.mutate()} disabled={!boardSession || ollamaReadiness.isPending || ollamaDemo.isPending}>Check local Ollama</Button>
              <Button size="sm" onClick={() => ollamaDemo.mutate()} disabled={!storageAvailable || !boardSession || !ollamaReadiness.data?.available || ollamaDemo.isPending}>{ollamaDemo.isPending ? "Running local model..." : "Run local model demo"}</Button>
            </div>
            {ollamaReadiness.data && <p role="status">{ollamaReadiness.data.available ? "Fixed model found in local inventory; inference not yet tested." : "Local model unavailable: " + (ollamaReadiness.data.reason ?? "unknown")}</p>}
            {ollamaReadiness.error && <p role="alert" className="text-destructive">Local Ollama check failed.</p>}
            {ollamaDemo.data && <p role="status">{ollamaDemo.data.status}: {ollamaDemo.data.summary ?? ollamaDemo.data.error}</p>}
            {ollamaDemo.error && <p role="alert" className="text-destructive">Local model demo request failed.</p>}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4" />
              Operator Controls
            </CardTitle>
            <CardDescription>Stored preferences only; these controls do not start an executor or grant a model access.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["enabled", "Personal AI enabled", ShieldCheck],
                ["daemonEnabled", "Local daemon", Monitor],
                ["browserControlEnabled", "Browser control", Eye],
                ["desktopControlEnabled", "Desktop mouse/keyboard", MousePointer2],
                ["screenshotVisionEnabled", "Screenshot vision", KeyRound],
              ].map(([key, label, Icon]) => (
                <label key={key as string} className="flex items-center gap-3 rounded-md border border-border p-3 text-sm">
                  <Checkbox
                    checked={Boolean(profile?.[key as keyof typeof profile])}
                    disabled={!storageAvailable || updateProfile.isPending}
                    onCheckedChange={(checked) => updateProfile.mutate({ [key as string]: boolPatch(checked) })}
                  />
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span>{label as string}</span>
                </label>
              ))}
            </div>

            {updateProfile.error && <p role="alert" className="text-sm text-destructive">{updateProfile.error.message}</p>}
            <div className="grid gap-2">
              <Label>Reasoning adapter</Label>
              <Select
                disabled={!storageAvailable || updateProfile.isPending}
                value={profile?.defaultAdapterType ?? "openrouter"}
                onValueChange={(value) => updateProfile.mutate({ defaultAdapterType: value as PersonalOperatorAdapterType })}
              >
                <SelectTrigger className="max-w-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {adapterOptions.map((adapter) => (
                    <SelectItem key={adapter.value} value={adapter.value}>{adapter.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Adapter preferences are not login status. API keys must use company secret references; this screen never asks for raw keys.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-base">Local Daemon</CardTitle>
            <CardDescription>A read-only check of the loopback daemon health format. Does not sign in or perform any desktop action.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Input aria-label="Loopback daemon URL" value={daemonBaseUrl} onChange={(event) => { setDaemonBaseUrl(event.target.value); daemonHealth.reset(); }} />
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => daemonHealth.mutate()} disabled={daemonHealth.isPending}>
                Check daemon
              </Button>
              {daemonHealth.data && <Badge variant={daemonHealth.data.ok ? "outline" : "destructive"}>{daemonHealth.data.ok ? "Daemon reports health" : daemonHealth.data.reason === "unrecognized" ? "Unrecognized service" : "Unavailable"}</Badge>}
            </div>
            {daemonHealth.error && (
              <p className="text-sm text-destructive">{daemonHealth.error instanceof Error ? daemonHealth.error.message : "Daemon check failed"}</p>
            )}
            <div className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">
              {daemonHealth.data?.daemon && <p>{daemonHealth.data.daemon.auth === "bearer" ? "Bearer authentication configured (login not verified)." : "Authentication disabled; do not authorize desktop actions."} {daemonHealth.data.daemon.desktopMouse ? "Mouse endpoints advertised." : "Windows mouse endpoints unavailable."}</p>}
              The standalone Windows daemon has mouse move/click and screenshot primitives. Browser DOM, keyboard input, authenticated daemon pairing and model-to-action execution are not implemented here.
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-lg">
        <CardHeader>
          <CardTitle className="text-base">Company Allowlist</CardTitle>
          <CardDescription>Stored company permissions for the planned operator. This page does not execute browser or desktop actions.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2">Company</th>
                <th>Read</th>
                <th>Write</th>
                <th>Browser</th>
                <th>Desktop</th>
                <th>Approval</th>
              </tr>
            </thead>
            <tbody>
              {(companiesQuery.data ?? []).map((company) => {
                const permission = permissionsByCompany.get(company.id);
                return (
                  <tr key={company.id} className="border-b last:border-0">
                    <td className="py-3 font-medium">{company.name}</td>
                    {(["readEnabled", "writeEnabled", "browserControlEnabled", "desktopControlEnabled", "approvalRequired"] as const).map((key) => (
                      <td key={key}>
                        <Checkbox
                          checked={permission?.[key] ?? key === "approvalRequired"}
                          disabled={!storageAvailable || updatePermission.isPending}
                          onCheckedChange={(checked) =>
                            updatePermission.mutate({ companyId: company.id, patch: { [key]: boolPatch(checked) } })
                          }
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-base">Create a pending run record</CardTitle>
            <CardDescription>Records can be queued only for the selected allowed company. No worker currently consumes this queue; a queued record is not an executed task.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Label htmlFor="personal-company">Company for this run record</Label>
            <select id="personal-company" aria-label="Company for this run record" className="rounded-md border bg-background p-2" disabled={companiesQuery.isLoading || createRun.isPending} value={companyId} onChange={(event) => setExplicitCompanyId(event.target.value)}>
              <option value="">Choose a company</option>
              {(companiesQuery.data ?? []).map((company) => <option key={company.id} value={company.id}>{company.name}{permissionsByCompany.get(company.id)?.readEnabled ? "" : " — read permission required"}</option>)}
            </select>
            <Textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Describe a future operator task; it will be saved, not executed." />
            <Button className="w-fit" disabled={!canQueue || createRun.isPending} onClick={() => createRun.mutate()}>
              <Play className="mr-2 h-4 w-4" />
              Save queued record
            </Button>
            {createRun.error && (
              <p className="text-sm text-destructive">{createRun.error instanceof Error ? createRun.error.message : "Run failed"}</p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-base">Recent Runs</CardTitle>
            <CardDescription>Actual local demo results and queued records are shown separately. A model-backed executor is not connected.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {(runsQuery.data ?? []).slice(0, 6).map((run) => (
              <div key={run.id} className="rounded-md border border-border p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{run.prompt}</span>
                  <Badge variant="secondary">{run.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{run.adapterType === "local_demo" ? "Local deterministic demo (no model)" : run.adapterType === "local_ollama_demo" ? "Local Ollama diagnostic (qwen3-vl:2b)" : `${run.adapterType} · run record`}</p>
                {run.summary && <p className="mt-1 text-xs text-muted-foreground">{run.summary}</p>}
                {run.status === "queued" && <p className="mt-1 text-xs text-muted-foreground">Queued only; no operator executor.</p>}
              </div>
            ))}
            {runsQuery.data?.length === 0 && <p className="text-sm text-muted-foreground">No Personal AI runs yet.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
