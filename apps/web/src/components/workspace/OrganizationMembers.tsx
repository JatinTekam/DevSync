import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, UserMinus, UserPlus, Users } from "lucide-react";
import {
  addOrganizationMember,
  getOrganizationMembers,
  removeOrganizationMember,
  type UserOrganization,
} from "../../lib/auth-api";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Input } from "../ui/input";

type OrganizationMembersProps = {
  organization: UserOrganization["organization"];
  role: UserOrganization["role"];
  accessToken: string;
};

export function OrganizationMembers({
  organization,
  role,
  accessToken,
}: OrganizationMembersProps) {
  const [email, setEmail] = useState("");
  const queryClient = useQueryClient();
  const canManageMembers = role === "OWNER" || role === "ADMIN";

  const membersQuery = useQuery({
    queryKey: ["organization-members", organization.id],
    queryFn: () => getOrganizationMembers(accessToken, organization.id),
  });

  const addMutation = useMutation({
    mutationFn: (memberEmail: string) =>
      addOrganizationMember(accessToken, organization.id, memberEmail),
    onSuccess: async () => {
      setEmail("");
      await queryClient.invalidateQueries({
        queryKey: ["organization-members", organization.id],
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) =>
      removeOrganizationMember(accessToken, organization.id, userId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["organization-members", organization.id],
      });
    },
  });

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();

    if (trimmedEmail) {
      addMutation.mutate(trimmedEmail);
    }
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="size-5 text-muted-foreground" />
            <CardTitle>Members</CardTitle>
          </div>
          {membersQuery.isSuccess && (
            <Badge variant="secondary">{membersQuery.data.length}</Badge>
          )}
        </div>
        <CardDescription>
          People who belong to {organization.name}.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {membersQuery.isPending && (
          <p className="text-sm text-muted-foreground">Loading members...</p>
        )}

        {membersQuery.isError && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-destructive" role="alert">
              Could not load organization members.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void membersQuery.refetch()}
            >
              <RefreshCw />
              Retry
            </Button>
          </div>
        )}

        {membersQuery.isSuccess && membersQuery.data.length === 0 && (
          <p className="text-sm text-muted-foreground">No members found.</p>
        )}

        {membersQuery.isSuccess && membersQuery.data.length > 0 && (
          <ul className="divide-y">
            {membersQuery.data.map((member) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium"
                  >
                    {member.user.email.charAt(0).toUpperCase()}
                  </span>
                  <span className="truncate text-sm font-medium">
                    {member.user.email}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant="outline">{member.role.toLowerCase()}</Badge>
                  {canManageMembers && member.role !== "OWNER" && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={removeMutation.isPending}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove ${member.user.email} from this organization?`,
                          )
                        ) {
                          removeMutation.mutate(member.user.id);
                        }
                      }}
                    >
                      <UserMinus />
                      {removeMutation.isPending &&
                      removeMutation.variables === member.user.id
                        ? "Removing..."
                        : "Remove"}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {canManageMembers && (
          <form onSubmit={handleAdd} className="flex gap-2 border-t pt-4">
            <label
              htmlFor={`member-email-${organization.id}`}
              className="sr-only"
            >
              Existing DevSync account email
            </label>
            <Input
              id={`member-email-${organization.id}`}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="teammate@example.com"
              maxLength={320}
              required
            />
            <Button
              type="submit"
              disabled={addMutation.isPending || !email.trim()}
            >
              <UserPlus />
              {addMutation.isPending ? "Adding..." : "Add"}
            </Button>
          </form>
        )}

        {addMutation.isError && (
          <p className="text-sm text-destructive" role="alert">
            {addMutation.error.message || "Could not add this member."}
          </p>
        )}

        {removeMutation.isError && (
          <p className="text-sm text-destructive" role="alert">
            {removeMutation.error.message || "Could not remove this member."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
