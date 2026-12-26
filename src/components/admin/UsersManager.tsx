"use client";

// /admin/users (FR-03): every user, admins first, with a search box and a role form each.

import { useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/PageState";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader } from "@/components/ui/Card";
import { TextField } from "@/components/ui/Field";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useAllUsers } from "@/lib/data/live";
import { UserRoleCard } from "./UserRoleCard";
import { searchUsers, sortUsers } from "./userList";

export function UsersManager() {
  const { profile } = useAuth();
  const users = useAllUsers();
  const [search, setSearch] = useState("");

  const sorted = useMemo(() => sortUsers(users.data), [users.data]);
  const visible = useMemo(() => searchUsers(sorted, search), [sorted, search]);

  const header = (
    <PageHeader
      title="Users"
      description="Change a user's role. Technicians also have a trade, which you see when assigning reports."
    />
  );

  if (users.loading) {
    return (
      <>
        {header}
        <LoadingState label="Loading users…" />
      </>
    );
  }

  if (users.error) {
    return (
      <>
        {header}
        <ErrorState title="Could not load users" message={users.error} />
      </>
    );
  }

  if (users.data.length === 0) {
    return (
      <>
        {header}
        <EmptyState title="No users yet" message="People appear here after they register." />
      </>
    );
  }

  return (
    <>
      {header}

      <Card className="mb-4">
        <TextField
          label="Search users"
          type="search"
          placeholder="Name or email"
          autoComplete="off"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <p aria-live="polite" className="mt-3 text-sm text-slate-700">
          Showing <span className="font-semibold text-slate-900">{visible.length}</span> of{" "}
          <span className="font-semibold text-slate-900">
            {users.data.length} {users.data.length === 1 ? "user" : "users"}
          </span>
        </p>
      </Card>

      {visible.length === 0 ? (
        <EmptyState
          title="No users match your search"
          message="Check the spelling, or search by part of the name or email."
          action={
            <Button variant="secondary" onClick={() => setSearch("")}>
              Clear search
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((user) => (
            <li key={user.id}>
              <UserRoleCard user={user} isSelf={user.id === profile?.uid} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
