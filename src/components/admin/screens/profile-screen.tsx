"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAdminAuth } from "@/lib/admin/auth";
import { supabase } from "@/integrations/supabase/client";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { profile, session } = useAdminAuth();
  const uid = profile?.id ?? session?.user?.id ?? null;

  const [name, setName] = useState(profile?.full_name ?? "");
  const [saving, setSaving] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? null);

  // Sync local form state only when the signed-in profile identity changes.
  // Guarding by id (not object identity) prevents a fresh profile object on
  // auth refresh from clobbering in-progress edits.
  const syncedProfileId = useRef<string | null>(null);
  useEffect(() => {
    const pid = profile?.id ?? null;
    if (pid === syncedProfileId.current) return;
    syncedProfileId.current = pid;
    setName(profile?.full_name ?? "");
    setAvatarUrl(profile?.avatar_url ?? null);
  }, [profile]);

  const saveName = useCallback(async () => {
    if (!uid) return;
    if (name === profile?.full_name) return;
    setSaving(true);
    try {
      const { error: updError } = await supabase
        .from("profiles")
        .update({ full_name: name || null })
        .eq("id", uid);
      if (updError) {
        toast.error(t("adminProfileSaveFailed"));
        return;
      }
      toast.success(t("adminProfileSaved"));
      // Profile refresh comes from the auth provider's onAuthStateChange / next load.
    } finally {
      setSaving(false);
    }
  }, [uid, name, profile?.full_name, t]);

  const handleAvatar = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!uid || !e.target.files?.[0]) return;
      const file = e.target.files[0];
      if (!/^image\/(jpeg|png)$/.test(file.type)) {
        toast.error(t("adminProfileAvatarTypeError"));
        return;
      }
      if (file.size > MAX_AVATAR_BYTES) {
        toast.error(t("adminProfileAvatarSizeError"));
        return;
      }
      setAvatarFile(file);
      setUploading(true);
      try {
        const ext = file.type === "image/png" ? "png" : "jpg";
        const path = `${uid}/avatar.${ext}`;
        const { error: upError } = await supabase.storage.from("avatars").upload(path, file, {
          upsert: true,
          contentType: file.type,
        });
        if (upError) throw upError;
        const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
        const { error: dbError } = await supabase
          .from("profiles")
          .update({ avatar_url: urlData.publicUrl })
          .eq("id", uid);
        if (dbError) throw dbError;
        setAvatarUrl(urlData.publicUrl);
        toast.success(t("adminProfileAvatarUpdated"));
      } catch {
        toast.error(t("adminProfileAvatarFailed"));
      } finally {
        setUploading(false);
        setAvatarFile(null);
      }
    },
    [uid, t],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{t("adminProfile")}</h1>
        <p className="text-sm text-muted-foreground">{t("adminProfileSubtitle")}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
        <div className="md:col-span-1">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={t("adminProfileAvatar")}
                width={96}
                height={96}
                loading="lazy"
                decoding="async"
                className="size-24 rounded-full border object-cover"
              />
            ) : (
              <div className="size-24 rounded-full border flex items-center justify-center text-muted-foreground">
                {profile?.email?.slice(0, 1).toUpperCase() ?? "?"}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="profile-avatar" className="text-sm font-medium">
                {t("adminProfileAvatar")}
              </Label>
              <p className="text-xs text-muted-foreground">{t("adminProfileAvatarHint")}</p>
            </div>
          </div>
          <label className="block mt-4">
            <Button
              variant="outline"
              onClick={(e) => {
                e.preventDefault();
                const input = document.getElementById("profile-avatar");
                input?.click();
              }}
              disabled={uploading}
            >
              {uploading ? t("adminProfileUploading") : t("adminProfileUpload")}
            </Button>
            <input
              id="profile-avatar"
              type="file"
              accept="image/jpeg,image/png"
              hidden
              onChange={handleAvatar}
            />
          </label>
        </div>

        <div className="md:col-span-3 space-y-4">
          <div className="space-y-1">
            <Label htmlFor="profile-full-name">{t("adminProfileFullName")}</Label>
            <Input
              id="profile-full-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saving}
              maxLength={200}
            />
            <p className="text-xs text-muted-foreground">{t("adminProfileNameHint")}</p>
          </div>

          <div className="space-y-1">
            <Label htmlFor="profile-email" className="flex items-center gap-1">
              {t("adminProfileEmail")}
              <span className="text-xs font-normal text-muted-foreground" aria-hidden="true">
                {t("adminProfileReadOnlySuffix")}
              </span>
            </Label>
            <Input
              id="profile-email"
              value={profile?.email ?? ""}
              readOnly
              className="bg-muted"
              dir="ltr"
            />
            <p className="text-xs text-muted-foreground">{t("adminProfileEmailReadonly")}</p>
          </div>

          <div className="space-y-1">
            <Label htmlFor="profile-role">{t("adminProfileRole")}</Label>
            <Input
              id="profile-role"
              value={profile?.role ? t(ROLE_LABEL_KEYS[profile.role] ?? "adminRoleUnknown") : ""}
              readOnly
              className="bg-muted"
            />
            <p className="text-xs text-muted-foreground">{t("adminProfileRoleReadonly")}</p>
          </div>

          <Button type="button" onClick={saveName} disabled={saving}>
            {saving ? t("adminProfileSaving") : t("adminProfileSave")}
          </Button>
        </div>
      </div>
    </div>
  );
}

const ROLE_LABEL_KEYS: Record<string, string> = {
  super_admin: "adminRoleSuperAdmin",
  content_editor: "adminRoleContentEditor",
  lead_manager: "adminRoleLeadManager",
  viewer: "adminRoleViewer",
};
