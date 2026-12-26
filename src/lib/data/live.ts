"use client";

// Live Firestore reads for pages (onSnapshot). Every query here matches firestore.rules:
// students query reporterId == uid, technicians query technicianId == uid, and only
// admins load everything. Pages never write to Firestore.

import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
  type Firestore,
  type FirestoreError,
  type Query,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { getClientDb } from "@/lib/firebase/client";
import { isDocId } from "@/lib/validation";
import type {
  BuildingDoc,
  HistoryEntryDoc,
  ReportDoc,
  Role,
  UserDoc,
  WithId,
} from "@/lib/types";

/** The queries pages may run. Serializable, so they can key React effects. */
export type LiveQuery =
  | { kind: "reportsByReporter"; uid: string }
  | { kind: "reportsByTechnician"; uid: string }
  | { kind: "allReports" }
  | { kind: "reportHistory"; reportId: string }
  | { kind: "buildings"; activeOnly: boolean }
  | { kind: "usersByRole"; role: Role }
  | { kind: "allUsers" };

export type LiveDocPath = { collection: "reports" | "users" | "buildings"; id: string };

function buildQuery(db: Firestore, q: LiveQuery): Query<DocumentData> {
  switch (q.kind) {
    case "reportsByReporter":
      return query(collection(db, "reports"), where("reporterId", "==", q.uid), orderBy("createdAt", "desc"));
    case "reportsByTechnician":
      return query(collection(db, "reports"), where("technicianId", "==", q.uid), orderBy("updatedAt", "desc"));
    case "allReports":
      return query(collection(db, "reports"), orderBy("createdAt", "desc"));
    case "reportHistory":
      return query(collection(db, "reports", q.reportId, "history"), orderBy("changedAt", "asc"));
    case "buildings":
      return q.activeOnly
        ? query(collection(db, "buildings"), where("active", "==", true))
        : query(collection(db, "buildings"));
    case "usersByRole":
      return query(collection(db, "users"), where("role", "==", q.role));
    case "allUsers":
      return query(collection(db, "users"));
  }
}

/** A message people can act on for a Firestore read error. */
export function firestoreErrorMessage(error: FirestoreError | Error | unknown): string {
  const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
  switch (code) {
    case "permission-denied":
      return "You do not have access to this, or it does not exist.";
    case "failed-precondition":
      return "This list needs a database index that has not been created yet. An admin should deploy firestore.indexes.json (see the README).";
    case "unavailable":
      return "You appear to be offline. The page will update when the connection returns.";
    case "unauthenticated":
      return "Your session has expired. Please sign in again.";
    default:
      return "Could not load the data. Please refresh the page.";
  }
}

export interface LiveListState<T> {
  data: WithId<T>[];
  loading: boolean;
  error: string | null;
}

export interface LiveDocState<T> {
  data: WithId<T> | null;
  loading: boolean;
  /** Set for permission errors and for documents that do not exist. */
  error: string | null;
  notFound: boolean;
}

interface Snapshot<V> {
  key: string | null;
  value: V;
  error: string | null;
  notFound: boolean;
}

const EMPTY: never[] = [];

/** Subscribes to a list query. Pass null to wait (for example until the user is known). */
export function useLiveQuery<T>(q: LiveQuery | null): LiveListState<T> {
  const key = q ? JSON.stringify(q) : null;
  const [snap, setSnap] = useState<Snapshot<WithId<T>[]>>({ key: null, value: EMPTY, error: null, notFound: false });

  useEffect(() => {
    if (key === null) return;
    let unsubscribe = () => {};
    let cancelled = false;
    try {
      const built = buildQuery(getClientDb(), JSON.parse(key) as LiveQuery);
      unsubscribe = onSnapshot(
        built,
        (result) => {
          const rows = result.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: "estimate" }) as T) }));
          setSnap({ key, value: rows, error: null, notFound: false });
        },
        (error) => {
          console.error("[firestore] list read failed:", error);
          setSnap({ key, value: EMPTY, error: firestoreErrorMessage(error), notFound: false });
        },
      );
    } catch (error) {
      Promise.resolve().then(() => {
        if (!cancelled) setSnap({ key, value: EMPTY, error: firestoreErrorMessage(error), notFound: false });
      });
    }
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [key]);

  const current = key !== null && snap.key === key;
  return {
    data: current ? snap.value : EMPTY,
    loading: key !== null && !current,
    error: current ? snap.error : null,
  };
}

/** Subscribes to one document. Pass null to wait. */
export function useLiveDoc<T>(path: LiveDocPath | null): LiveDocState<T> {
  const key = path ? JSON.stringify(path) : null;
  const [snap, setSnap] = useState<Snapshot<WithId<T> | null>>({ key: null, value: null, error: null, notFound: false });

  useEffect(() => {
    if (key === null) return;
    let unsubscribe = () => {};
    let cancelled = false;
    try {
      const { collection: name, id } = JSON.parse(key) as LiveDocPath;
      if (!isDocId(id)) {
        // A malformed address (for example /reports/a%2Fb) is shown as "not found".
        Promise.resolve().then(() => {
          if (!cancelled) setSnap({ key, value: null, error: "This item does not exist.", notFound: true });
        });
        return () => {
          cancelled = true;
        };
      }
      unsubscribe = onSnapshot(
        doc(getClientDb(), name, id),
        (result) => {
          if (!result.exists()) {
            setSnap({ key, value: null, error: "This item does not exist.", notFound: true });
            return;
          }
          const value = { id: result.id, ...(result.data({ serverTimestamps: "estimate" }) as T) };
          setSnap({ key, value, error: null, notFound: false });
        },
        (error) => {
          // Firestore reports a document you may not read the same way as one that does
          // not exist, so both are treated as "not found" for the user.
          console.error("[firestore] document read failed:", error);
          const denied = error.code === "permission-denied";
          setSnap({ key, value: null, error: firestoreErrorMessage(error), notFound: denied });
        },
      );
    } catch (error) {
      Promise.resolve().then(() => {
        if (!cancelled) setSnap({ key, value: null, error: firestoreErrorMessage(error), notFound: false });
      });
    }
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [key]);

  const current = key !== null && snap.key === key;
  return {
    data: current ? snap.value : null,
    loading: key !== null && !current,
    error: current ? snap.error : null,
    notFound: current ? snap.notFound : false,
  };
}

// ---------------------------------------------------------------------------
// Named hooks for each page
// ---------------------------------------------------------------------------

/** Student: own reports, newest first. */
export function useMyReports(uid: string | null | undefined) {
  return useLiveQuery<ReportDoc>(uid ? { kind: "reportsByReporter", uid } : null);
}

/** Technician: reports assigned to them, most recently updated first. */
export function useTechnicianReports(uid: string | null | undefined) {
  return useLiveQuery<ReportDoc>(uid ? { kind: "reportsByTechnician", uid } : null);
}

/** Admin: every report, newest first. */
export function useAllReports(enabled = true) {
  return useLiveQuery<ReportDoc>(enabled ? { kind: "allReports" } : null);
}

/** One report (anyone allowed by the rules). */
export function useReport(id: string | null | undefined) {
  return useLiveDoc<ReportDoc>(id ? { collection: "reports", id } : null);
}

/** A report's history, oldest first. */
export function useReportHistory(reportId: string | null | undefined) {
  return useLiveQuery<HistoryEntryDoc>(reportId ? { kind: "reportHistory", reportId } : null);
}

/** Buildings for the report form (active only) or for admin filters (all). Unsorted. */
export function useBuildings(activeOnly: boolean) {
  return useLiveQuery<BuildingDoc>({ kind: "buildings", activeOnly });
}

/** Admin: users with the technician role. */
export function useTechnicians(enabled = true) {
  return useLiveQuery<UserDoc>(enabled ? { kind: "usersByRole", role: "technician" } : null);
}

/** Admin: every user. */
export function useAllUsers(enabled = true) {
  return useLiveQuery<UserDoc>(enabled ? { kind: "allUsers" } : null);
}
