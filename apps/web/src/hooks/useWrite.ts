import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { projectsApi } from "@/services/projectsApi";
import type { RequestOptions } from "@/axios/axios";
export function useWrite() {
  const [send, { isLoading }] = projectsApi.useManageMutation();
  const t = useTranslations("projects");
  async function write(options: RequestOptions, done?: () => void) {
    const r = await send(options);
    if (r.error) {
      const status = "status" in r.error ? r.error.status : 0;
      toast.error(
        t(
          "code" in r.error && r.error.code === "LAST_ADMIN"
            ? "lastAdmin"
            : "code" in r.error && r.error.code === "TEAM_IN_PROJECT"
              ? "teamInProject"
              : "code" in r.error && r.error.code === "KEY_IN_USE"
                ? "keyInUse"
                : status === 412
                  ? "conflict"
                  : status === 409
                    ? "exists"
                    : [403, 404].includes(status)
                      ? "noAccess"
                      : "retry",
        ),
      );
      return false;
    }
    toast.success(t("saved"));
    done?.();
    return true;
  }
  return { write, isLoading };
}
