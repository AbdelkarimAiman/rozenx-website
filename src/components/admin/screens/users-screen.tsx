"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAdminAuth, type AdminRole } from "@/lib/admin/auth";
import { FormField } from "../form-field";
import { RoleGate } from "../role-gate";
import { StatusBadge } from "../status-badge";
import { ConfirmDialog } from "../confirm-dialog";
import { listProfiles, updateProfile, type InviteRole, inviteUser } from "@/lib/admin/users";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const INVITE_ROLES: InviteRole[] = ["content_editor", "lead_manager", "viewer"];
const ALL_ROLES: AdminRole[] = ["super_admin", "content_editor", "lead_manager", "viewer"];

function roleOptionLabel(role: AdminRole, t: (k: string) => string): string {
  switch (role) {
    case "super_admin":
      return t("adminRoleSuperAdmin");
    case "content_editor":
      return t("adminRoleContentEditor");
    case "lead_manager":
      return t("adminRoleLeadManager");
    case "viewer":
      return t("adminRoleViewer");
  }
}

function formatJoined(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function UsersScreen() {
  const { t } = useTranslation();
  const { role: myRole, profile: myProfile, session } = useAdminAuth();
  const accessToken = session?.access_token ?? null;
  const myId = myProfile?.id ?? null;

  const [rows, setRows] = useState<
    {
      id: string;
      email: string;
      full_name: string | null;
      role: AdminRole;
      is_active: boolean;
      invited_by: string | null;
      inviter_name: string | null;
      created_at: string;
      updated_at: string;
    }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<AdminRole | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");

  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState({
    email: "",
    full_name: "",
    role: "content_editor" as InviteRole,
  });
  const [inviteError, setInviteError] = useState("");
  const [inviting, setInviting] = useState(false);

  const [roleChangeOpen, setRoleChangeOpen] = useState(false);
  const [rcTarget, setRcTarget] = useState<{ id: string; name: string; role: AdminRole } | null>(
    null,
  );
  const [rcRole, setRcRole] = useState<AdminRole>("content_editor");
  const [rcSaving, setRcSaving] = useState(false);

  const [suspendOpen, setSuspendOpen] = useState(false);
  const [srTarget, setSrTarget] = useState<{ id: string; name: string; active: boolean } | null>(
    null,
  );
  const [srSaving, setSrSaving] = useState(false);

  const [changingId, setChangingId] = useState<string | null>(null);

  const activeSuperCount = useMemo(
    () => rows.filter((r) => r.role === "super_admin" && r.is_active).length,
    [rows],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listProfiles();
      setRows(data);
    } catch {
      setError(t("adminUsersLoadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    // RoleGate below owns the UX denial; keep denied roles at zero fetches.
    if (myRole !== "super_admin") return;
    void load();
  }, [load, myRole]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((r) => {
      const match =
        !q || (r.full_name ?? "").toLowerCase().includes(q) || r.email.toLowerCase().includes(q);
      const roleMatch = roleFilter === "all" || r.role === roleFilter;
      const statusMatch = statusFilter === "all" || (statusFilter === "active") === r.is_active;
      return match && roleMatch && statusMatch;
    });
  }, [rows, search, roleFilter, statusFilter]);

  const disabledReason = useCallback(
    (targetId: string): string | null => {
      if (targetId === myId) return t("adminUserSelfRoleDisabled");
      const target = rows.find((r) => r.id === targetId);
      const isLastSuper =
        activeSuperCount <= 1 && target?.role === "super_admin" && target?.is_active;
      if (isLastSuper) return t("adminUserLastSuperDisabled");
      return null;
    },
    [activeSuperCount, myId, rows, t],
  );

  const openRoleChange = useCallback(
    (id: string, name: string, role: AdminRole) => {
      const reason = disabledReason(id);
      if (reason) {
        toast.error(reason);
        return;
      }
      setRcTarget({ id, name, role });
      setRcRole(role);
      setRoleChangeOpen(true);
    },
    [disabledReason],
  );

  const saveRoleChange = useCallback(async () => {
    if (!rcTarget || !accessToken) return;
    setRcSaving(true);
    try {
      const { ok, error } = await updateProfile(rcTarget.id, { role: rcRole });
      if (!ok) {
        toast.error(error ?? t("adminUserUpdateFailed"));
        return;
      }
      toast.success(t("adminUserUpdated"));
      setRoleChangeOpen(false);
      await load();
    } finally {
      setRcSaving(false);
    }
  }, [rcTarget, rcRole, accessToken, t, load]);

  const openSuspend = useCallback(
    (id: string, name: string, active: boolean) => {
      if (id === myId) {
        toast.error(t("adminUserSelfSuspendDisabled"));
        return;
      }
      setSrTarget({ id, name, active });
      setSuspendOpen(true);
    },
    [myId, t],
  );

  const saveSuspend = useCallback(async () => {
    if (!srTarget) return;
    setSrSaving(true);
    try {
      const { ok, error } = await updateProfile(srTarget.id, {
        is_active: !srTarget.active,
      });
      if (!ok) {
        toast.error(error ?? t("adminUserUpdateFailed"));
        return;
      }
      toast.success(srTarget.active ? t("adminUserSuspend") : t("adminUserReactivate"));
      setSuspendOpen(false);
      await load();
    } finally {
      setSrSaving(false);
    }
  }, [srTarget, t, load]);

  const submitInvite = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!accessToken) return;
      setInviteError("");
      setInviting(true);
      try {
        const { ok, error } = await inviteUser(accessToken, {
          email: invite.email.trim().toLowerCase(),
          full_name: invite.full_name.trim(),
          role: invite.role,
        });
        if (!ok) {
          if (error === "duplicate") {
            setInviteError(t("adminInviteDuplicate"));
          } else {
            setInviteError(t("adminInviteError"));
          }
          return;
        }
        toast.success(t("adminInviteSuccess", { email: invite.email }));
        setInvite({ email: "", full_name: "", role: "content_editor" as InviteRole });
        setInviteOpen(false);
        await load();
      } finally {
        setInviting(false);
      }
    },
    [invite, accessToken, t, load],
  );

  return (
    <RoleGate allowed={["super_admin"]}>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t("adminUsers")}</h1>
          <p className="text-sm text-muted-foreground">{t("adminUsersSubtitle")}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="md:col-span-2">
            <FormField id="users-search" label={t("adminUsersSearch")}>
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("adminUsersSearch")}
              />
            </FormField>
          </div>
          <div>
            <FormField id="users-role-filter" label={t("adminUsersFilterRoleAll")}>
              <Select
                value={roleFilter}
                onValueChange={(v) => setRoleFilter(v as AdminRole | "all")}
              >
                <SelectValue placeholder={t("adminUsersFilterRoleAll")} />
                <SelectContent>
                  {ALL_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {roleOptionLabel(r, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
                <SelectTrigger id="users-role-filter">
                  <SelectValue />
                </SelectTrigger>
              </Select>
            </FormField>
          </div>
          <div>
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as "all" | "active" | "suspended")}
            >
              <SelectValue placeholder={t("adminUsersFilterStatusAll")} />
              <SelectContent>
                <SelectItem value="all">{t("adminUsersFilterStatusAll")}</SelectItem>
                <SelectItem value="active">{t("adminUsersFilterActive")}</SelectItem>
                <SelectItem value="suspended">{t("adminUsersFilterSuspended")}</SelectItem>
              </SelectContent>
              <SelectTrigger aria-label={t("adminUsersFilterStatusAll")}>
                <SelectValue />
              </SelectTrigger>
            </Select>
          </div>
          <div>
            <Button onClick={() => setInviteOpen(true)} disabled={inviting}>
              {inviting ? t("adminInviteSubmit") + "…" : t("adminInvite")}
            </Button>
          </div>
        </div>

        <div role="region" aria-label={t("adminUsers")} className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky top-0 z-10 bg-background">
                  {t("adminUsersColName")}
                </TableHead>
                <TableHead className="sticky top-0 z-10 bg-background">
                  {t("adminUsersColEmail")}
                </TableHead>
                <TableHead className="sticky top-0 z-10 bg-background">
                  {t("adminUsersColRole")}
                </TableHead>
                <TableHead className="sticky top-0 z-10 bg-background">
                  {t("adminUsersColStatus")}
                </TableHead>
                <TableHead className="sticky top-0 z-10 bg-background">
                  {t("adminUsersColInvitedBy")}
                </TableHead>
                <TableHead className="sticky top-0 z-10 bg-background">
                  {t("adminUsersColJoined")}
                </TableHead>
                <TableHead className="sticky top-0 z-10 bg-background">
                  {t("adminUsersColActions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-4">
                    {error ?? (loading ? "" : t("adminNoMatches"))}
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((r) => {
                const isSelf = r.id === myId;
                const rowDisabled = changingId === r.id;
                const roleReason = disabledReason(r.id);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.full_name ?? r.email}
                      {isSelf ? (
                        <span
                          className="ms-2 inline-flex items-center gap-1 rounded-full border border-foreground bg-background px-1.5 py-0 text-[10px] font-semibold"
                          aria-label={t("adminUsersYou")}
                        >
                          {t("adminUsersYou")}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell dir="ltr">{r.email}</TableCell>
                    <TableCell>
                      <StatusBadge status={r.role} label={roleOptionLabel(r.role, t)} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={r.is_active ? "active" : "suspended"}
                        label={
                          r.is_active ? t("adminUsersFilterActive") : t("adminUsersFilterSuspended")
                        }
                      />
                    </TableCell>
                    <TableCell dir="ltr">{r.inviter_name ?? (r.invited_by ? "—" : "—")}</TableCell>
                    <TableCell dir="ltr">{formatJoined(r.created_at)}</TableCell>
                    <TableCell className="space-y-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openRoleChange(r.id, r.full_name ?? r.email, r.role)}
                        disabled={rowDisabled || isSelf || !!roleReason}
                        aria-describedby={roleReason ? `role-reason-${r.id}` : undefined}
                      >
                        {t("adminUserRole")}
                      </Button>
                      <Button
                        size="sm"
                        variant={r.is_active ? "destructive" : "default"}
                        onClick={() => openSuspend(r.id, r.full_name ?? r.email, r.is_active)}
                        disabled={rowDisabled || isSelf}
                        aria-describedby={isSelf ? `suspend-reason-${r.id}` : undefined}
                      >
                        {r.is_active ? t("adminUserSuspend") : t("adminUserReactivate")}
                      </Button>
                      {roleReason ? (
                        <p
                          id={`role-reason-${r.id}`}
                          className="flex items-center gap-1 text-xs text-muted-foreground"
                        >
                          <Lock aria-hidden="true" className="size-3.5 shrink-0" />
                          {roleReason}
                        </p>
                      ) : null}
                      {isSelf ? (
                        <p
                          id={`suspend-reason-${r.id}`}
                          className="flex items-center gap-1 text-xs text-muted-foreground"
                        >
                          <Lock aria-hidden="true" className="size-3.5 shrink-0" />
                          {t("adminUserSelfSuspendDisabled")}
                        </p>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("adminInviteTitle")}</DialogTitle>
              <DialogDescription>{t("adminUsersInviteDescription")}</DialogDescription>
            </DialogHeader>
            <form onSubmit={submitInvite} className="space-y-4 pt-4">
              <FormField
                id="invite-email"
                label={t("adminInviteEmail")}
                required
                {...(inviteError ? { error: t("adminInviteDuplicate") } : {})}
              >
                <Input
                  id="invite-email"
                  value={invite.email}
                  onChange={(e) => setInvite({ ...invite, email: e.target.value })}
                  type="email"
                />
              </FormField>
              <FormField id="invite-full-name" label={t("adminInviteFullName")} required>
                <Input
                  id="invite-full-name"
                  value={invite.full_name}
                  onChange={(e) => setInvite({ ...invite, full_name: e.target.value })}
                />
              </FormField>
              <FormField id="invite-role" label={t("adminInviteRole")}>
                <Select
                  value={invite.role}
                  onValueChange={(v) => setInvite({ ...invite, role: v as InviteRole })}
                >
                  <SelectValue placeholder={t("adminInviteRole")} />
                  <SelectTrigger id="invite-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INVITE_ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {roleOptionLabel(r as AdminRole, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <DialogFooter>
                <Button type="button" onClick={() => setInviteOpen(false)}>
                  {t("adminCancel")}
                </Button>
                <Button type="submit" disabled={inviting || !invite.email || !invite.full_name}>
                  {inviting ? t("adminInviteSending") : t("adminInviteSubmit")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={roleChangeOpen}
          onOpenChange={setRoleChangeOpen}
          title={
            rcTarget
              ? t("adminUserRoleConfirm", {
                  name: rcTarget.name,
                  role: roleOptionLabel(rcRole, t),
                })
              : ""
          }
          {...(rcTarget
            ? {
                description: t("adminUserRoleChangeDescription", {
                  name: rcTarget.name,
                  role: roleOptionLabel(rcRole, t),
                }),
              }
            : {})}
          confirmLabel={t("adminConfirm")}
          cancelLabel={t("adminCancel")}
          onConfirm={saveRoleChange}
        >
          {rcTarget && (
            <FormField id="rc-role" label={t("adminInviteRole")}>
              <Select value={rcRole} onValueChange={(v) => setRcRole(v as AdminRole)}>
                <SelectValue placeholder={t("adminInviteRole")} />
                <SelectTrigger id="rc-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {roleOptionLabel(r, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          )}
        </ConfirmDialog>

        <ConfirmDialog
          open={suspendOpen}
          onOpenChange={setSuspendOpen}
          title={
            srTarget
              ? t(srTarget.active ? "adminUserSuspendConfirm" : "adminUserReactivateConfirm", {
                  name: srTarget.name,
                })
              : ""
          }
          {...(srTarget
            ? {
                description: t(
                  srTarget.active
                    ? "adminUserSuspendDescription"
                    : "adminUserReactivateDescription",
                ),
              }
            : {})}
          confirmLabel={t("adminConfirm")}
          cancelLabel={t("adminCancel")}
          destructive={srTarget ? srTarget.active : false}
          onConfirm={saveSuspend}
        />
      </div>
    </RoleGate>
  );
}
