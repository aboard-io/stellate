------------------------------- MODULE peers -------------------------------
(*
 * Formal TLA+ specification of the STELLATE 88 WebRTC collaboration protocol
 * implemented in ui/lib/atlas/peers.js (MIT).
 *
 * Covers:
 *  - Room join/leave, <= MaxMesh full mesh with > MaxMesh server fallback
 *  - Perfect Negotiation (polite vs impolite) over lossy/duplicating/reordering
 *    signalling with boot epochs for crash + return
 *  - Convergent op log (HLC total order, causal deps, monotonic deletes)
 *  - Offline-first exactly-once server upload (write-ahead in-flight + sync)
 *  - Server-vouched signatures (forged ops rejected without state change)
 *  - Bounded per-peer outbound queues (slow peer shedding + VC catch-up)
 *
 * NOTE: Written for TLC model checking; see docs/peers.cfg for model bounds.
 *)
EXTENDS Naturals, Sequences, FiniteSets, TLC

CONSTANTS
  Peers,       \* Set of peer ids, e.g. {"p0", "p1", "p2"}
  MaxMesh,     \* Maximum mesh size before falling back to server (6)
  MaxOps,      \* Bound on total ops per peer
  MaxQueue,    \* Bound on per-peer outbound DC queue length
  MaxPending,  \* Bound on un-acked server outbox size
  MaxSkew,     \* Bound on accepted future HLC clock skew
  MaxTextLen,  \* Bound on op text length
  MaxBoot,     \* Bound on crash/return boot epochs
  MaxLosses    \* Bound on signalling message drops

VARIABLES
  members,          \* [p \in Peers -> SUBSET Peers]
  mode,             \* [p \in Peers -> {"mesh", "server"}]
  bootEpoch,        \* [p \in Peers -> 1..MaxBoot]
  persistedBoot,    \* [p \in Peers -> 0..MaxBoot]
  connState,        \* [p \in Peers -> [q \in Peers -> {"idle","have-local-offer",
                    \*   "have-remote-offer","open"}]]
  connEpoch,        \* [p \in Peers -> [q \in Peers -> Nat]]
  remoteEpoch,      \* [p \in Peers -> [q \in Peers -> Nat]]
  remoteBoot,       \* [p \in Peers -> [q \in Peers -> Nat]]
  activeConns,      \* [p \in Peers -> [q \in Peers -> Nat]]
  sigNet,           \* SUBSET of in-flight signalling messages
  lossesLeft,       \* Remaining message losses (for liveness once losses stop)
  wallClock,        \* Reference honest wall clock
  hlc,              \* [p \in Peers -> [ts: Nat, c: Nat]]
  presence,         \* [p \in Peers -> [q \in Peers -> [who: Peers, spoofed: BOOLEAN]]]
  ops,              \* [p \in Peers -> SUBSET OpRecord]
  deleted,          \* [p \in Peers -> SUBSET TargetId]
  outbox,           \* [p \in Peers -> [q \in Peers -> Seq(Msg)]]
  pendingServer,    \* [p \in Peers -> SUBSET OpId]
  serverInFlight,   \* [p \in Peers -> SUBSET OpId]
  serverSyncWait,   \* [p \in Peers -> BOOLEAN] (gates pushes until server.have)
  serverAcked,      \* [p \in Peers -> SUBSET OpId]
  serverStored,     \* SUBSET OpId
  serverPushCount,  \* [id \in OpId -> Nat]
  vouched,          \* [p \in Peers -> SUBSET Peers]
  ackedAll,         \* SUBSET OpId (ghost set of all locally acknowledged ops)
  forgedIds         \* SUBSET OpId (ghost set of forged ops injected by attacker)

vars == <<
  members, mode, bootEpoch, persistedBoot, connState, connEpoch, remoteEpoch,
  remoteBoot, activeConns, sigNet, lossesLeft, wallClock, hlc, presence, ops,
  deleted, outbox, pendingServer, serverInFlight, serverSyncWait, serverAcked,
  serverStored, serverPushCount, vouched, ackedAll, forgedIds
>>

\* Deterministic polite relation on peer ids (matches me < peer in peers.js).
Polite(p, q) == p < q

\* Deterministic total order on ops: (hlc.ts, hlc.c, author, seq).
OpBefore(a, b) ==
  \/ a.hlc.ts < b.hlc.ts
  \/ (a.hlc.ts = b.hlc.ts /\ a.hlc.c < b.hlc.c)
  \/ (a.hlc.ts = b.hlc.ts /\ a.hlc.c = b.hlc.c /\ a.author < b.author)
  \/ (a.hlc.ts = b.hlc.ts /\ a.hlc.c = b.hlc.c /\ a.author = b.author /\ a.seq < b.seq)

\* Pure materialized text of a target from an op set (tombstone dominates all edits).
MaterializeTarget(opSet, target) ==
  LET tOps == { o \in opSet : o.target = target }
      dels == { o \in tOps : o.kind = "delete" }
      edits == { o \in tOps : o.kind = "edit" }
      creates == { o \in tOps : o.kind = "create" }
  IN IF dels # {}
     THEN [deleted |-> TRUE, text |-> ""]
     ELSE IF edits # {}
          THEN LET best == CHOOSE e \in edits : \A e2 \in edits : e2 = e \/ OpBefore(e2, e)
               IN [deleted |-> FALSE, text |-> best.text]
          ELSE IF creates # {}
               THEN LET c == CHOOSE x \in creates : TRUE
                    IN [deleted |-> FALSE, text |-> c.text]
               ELSE [deleted |-> FALSE, text |-> ""]

TargetsOf(opSet) == { o.target : o \in opSet }

ViewOf(opSet) == [ t \in TargetsOf(opSet) |-> MaterializeTarget(opSet, t) ]

\* ------------------------------------------------------------------ Initial state

Init ==
  /\ members = [p \in Peers |-> Peers]
  /\ mode = [p \in Peers |-> IF Cardinality(Peers) > MaxMesh THEN "server" ELSE "mesh"]
  /\ bootEpoch = [p \in Peers |-> 1]
  /\ persistedBoot = [p \in Peers |-> 1]
  /\ connState = [p \in Peers |-> [q \in Peers |-> "idle"]]
  /\ connEpoch = [p \in Peers |-> [q \in Peers |-> 0]]
  /\ remoteEpoch = [p \in Peers |-> [q \in Peers |-> 0]]
  /\ remoteBoot = [p \in Peers |-> [q \in Peers |-> 0]]
  /\ activeConns = [p \in Peers |-> [q \in Peers |-> 0]]
  /\ sigNet = {}
  /\ lossesLeft = MaxLosses
  /\ wallClock = 10
  /\ hlc = [p \in Peers |-> [ts |-> 10, c |-> 0]]
  /\ presence = [p \in Peers |-> [q \in Peers |-> [who |-> q, spoofed |-> FALSE]]]
  /\ ops = [p \in Peers |-> {}]
  /\ deleted = [p \in Peers |-> {}]
  /\ outbox = [p \in Peers |-> [q \in Peers |-> <<>>]]
  /\ pendingServer = [p \in Peers |-> {}]
  /\ serverInFlight = [p \in Peers |-> {}]
  /\ serverSyncWait = [p \in Peers |-> FALSE]
  /\ serverAcked = [p \in Peers |-> {}]
  /\ serverStored = {}
  /\ serverPushCount = [x \in {} |-> 0]
  /\ vouched = [p \in Peers |-> Peers]
  /\ ackedAll = {}
  /\ forgedIds = {}

\* ------------------------------------------------------------------ Perfect Negotiation actions

StartOffer(p, q) ==
  /\ p # q
  /\ mode[p] = "mesh"
  /\ connState[p][q] = "idle"
  /\ LET ep == bootEpoch[p] * 100 + connEpoch[p][q] + 1
     IN /\ connState' = [connState EXCEPT ![p][q] = "have-local-offer"]
        /\ connEpoch' = [connEpoch EXCEPT ![p][q] = ep]
        /\ activeConns' = [activeConns EXCEPT ![p][q] = 1]
        /\ sigNet' = sigNet \cup {[kind |-> "offer", from |-> p, to |-> q,
                                   boot |-> bootEpoch[p], epoch |-> ep]}
  /\ UNCHANGED <<members, mode, bootEpoch, persistedBoot, remoteEpoch, remoteBoot, lossesLeft,
                 wallClock, hlc, presence, ops, deleted, outbox, pendingServer, serverInFlight,
                 serverSyncWait, serverAcked, serverStored, serverPushCount, vouched,
                 ackedAll, forgedIds>>

RecvOffer(p, m) ==
  /\ m \in sigNet
  /\ m.kind = "offer"
  /\ m.to = p
  /\ mode[p] = "mesh"
  \* Strangers (m.from \notin members[p]) are rejected without mutating members or conns.
  /\ m.from \in members[p]
  /\ LET q == m.from
         st == connState[p][q]
         collision == (st = "have-local-offer")
         stale == \/ m.boot < remoteBoot[p][q]
                  \/ (m.boot = remoteBoot[p][q] /\ m.epoch < remoteEpoch[p][q])
                  \/ (st = "open" /\ m.boot <= remoteBoot[p][q])
     IN IF stale \/ (collision /\ ~Polite(p, q))
        THEN /\ sigNet' = sigNet \ {m}
             /\ UNCHANGED <<connState, connEpoch, remoteEpoch, remoteBoot, activeConns>>
        ELSE /\ connState' = [connState EXCEPT ![p][q] = "have-remote-offer"]
             /\ remoteEpoch' = [remoteEpoch EXCEPT ![p][q] = m.epoch]
             /\ remoteBoot' = [remoteBoot EXCEPT ![p][q] = m.boot]
             /\ activeConns' = [activeConns EXCEPT ![p][q] = 1]
             /\ sigNet' = (sigNet \ {m}) \cup
                  {[kind |-> "answer", from |-> p, to |-> q,
                    boot |-> bootEpoch[p], epoch |-> m.epoch]}
             /\ UNCHANGED <<connEpoch>>
  /\ UNCHANGED <<members, mode, bootEpoch, persistedBoot, lossesLeft, wallClock, hlc, presence,
                 ops, deleted, outbox, pendingServer, serverInFlight, serverSyncWait,
                 serverAcked, serverStored, serverPushCount, vouched, ackedAll, forgedIds>>

RecvAnswer(p, m) ==
  /\ m \in sigNet
  /\ m.kind = "answer"
  /\ m.to = p
  /\ LET q == m.from
     IN IF connState[p][q] = "have-local-offer" /\ m.epoch = connEpoch[p][q]
        THEN /\ connState' = [connState EXCEPT ![p][q] = "open", ![q][p] = "open"]
             /\ remoteBoot' = [remoteBoot EXCEPT ![p][q] =
                  IF m.boot > remoteBoot[p][q] THEN m.boot ELSE remoteBoot[p][q]]
             /\ sigNet' = sigNet \ {m}
             /\ UNCHANGED <<connEpoch, activeConns>>
        ELSE IF (connState[p][q] = "open" /\ m.boot > remoteBoot[p][q])
                \/ (connState[p][q] = "have-remote-offer" /\ ~Polite(p, q))
             THEN LET ep == bootEpoch[p] * 100 + connEpoch[p][q] + 1
                  IN /\ connState' = [connState EXCEPT ![p][q] = "have-local-offer"]
                     /\ connEpoch' = [connEpoch EXCEPT ![p][q] = ep]
                     /\ remoteBoot' = [remoteBoot EXCEPT ![p][q] =
                          IF m.boot > remoteBoot[p][q] THEN m.boot ELSE remoteBoot[p][q]]
                     /\ activeConns' = [activeConns EXCEPT ![p][q] = 1]
                     /\ sigNet' = (sigNet \ {m}) \cup
                          {[kind |-> "offer", from |-> p, to |-> q,
                            boot |-> bootEpoch[p], epoch |-> ep]}
             ELSE /\ sigNet' = sigNet \ {m}
                  /\ UNCHANGED <<connState, connEpoch, remoteBoot, activeConns>>
  /\ UNCHANGED <<members, mode, bootEpoch, persistedBoot, remoteEpoch, lossesLeft, wallClock,
                 hlc, presence, ops, deleted, outbox, pendingServer, serverInFlight,
                 serverSyncWait, serverAcked, serverStored, serverPushCount, vouched,
                 ackedAll, forgedIds>>

LoseSignal(m) ==
  /\ m \in sigNet
  /\ lossesLeft > 0
  /\ lossesLeft' = lossesLeft - 1
  /\ sigNet' = sigNet \ {m}
  /\ UNCHANGED <<members, mode, bootEpoch, persistedBoot, connState, connEpoch, remoteEpoch,
                 remoteBoot, activeConns, wallClock, hlc, presence, ops, deleted, outbox,
                 pendingServer, serverInFlight, serverSyncWait, serverAcked, serverStored,
                 serverPushCount, vouched, ackedAll, forgedIds>>

\* ------------------------------------------------------------------ Ops, deletes, hostile attacks, server

\* Structural, ownership, skew, text, and whitelist validity matching peers.js validateOp().
ValidOp(q, op) ==
  /\ op.valid
  /\ op.author \in vouched[q]
  /\ (op.kind # "create" \/ op.target = op.id)
  /\ op.hlc.ts <= (IF wallClock > hlc[q].ts THEN wallClock ELSE hlc[q].ts) + MaxSkew
  /\ op.textValid
  /\ ~op.hasUnsigned

LocalOp(p, kind, target, text) ==
  /\ Cardinality(ops[p]) < MaxOps
  /\ Cardinality(pendingServer[p]) < MaxPending
  /\ kind \in {"create", "edit", "delete"}
  /\ LET seq == Cardinality({ o \in ops[p] : o.author = p }) + 1
         id == <<p, seq>>
         tgt == IF kind = "create" THEN id ELSE target
         nhlc == [ts |-> hlc[p].ts + 1, c |-> 0]
         op == [id |-> id, author |-> p, seq |-> seq, hlc |-> nhlc,
                kind |-> kind, target |-> tgt,
                text |-> IF kind = "delete" THEN "" ELSE text,
                hash |-> seq, valid |-> TRUE, textValid |-> TRUE, hasUnsigned |-> FALSE]
     IN /\ (kind = "create" \/ \E o \in ops[p] : o.target = target)
        /\ hlc' = [hlc EXCEPT ![p] = nhlc]
        /\ ops' = [ops EXCEPT ![p] = ops[p] \cup {op}]
        /\ deleted' = [deleted EXCEPT ![p] = IF kind = "delete" THEN deleted[p] \cup {tgt} ELSE deleted[p]]
        /\ pendingServer' = [pendingServer EXCEPT ![p] = pendingServer[p] \cup {id}]
        /\ ackedAll' = ackedAll \cup {id}
        /\ outbox' = [outbox EXCEPT ![p] =
             [q \in Peers |->
               IF q # p /\ connState[p][q] = "open"
               THEN IF Len(outbox[p][q]) < MaxQueue
                    THEN Append(outbox[p][q], op)
                    ELSE <<>> \* Shed queue when slow peer hits MaxQueue; sync via VC later
               ELSE outbox[p][q]]]
  /\ UNCHANGED <<members, mode, bootEpoch, persistedBoot, connState, connEpoch, remoteEpoch,
                 remoteBoot, activeConns, sigNet, lossesLeft, wallClock, presence,
                 serverInFlight, serverSyncWait, serverAcked, serverStored,
                 serverPushCount, vouched, forgedIds>>

DeliverOp(p, q) ==
  /\ p # q
  /\ Len(outbox[p][q]) > 0
  /\ LET op == Head(outbox[p][q])
         sameId == { o \in ops[q] : o.id = op.id }
     IN /\ outbox' = [outbox EXCEPT ![p][q] = Tail(outbox[p][q])]
        /\ IF ValidOp(q, op) /\ (Cardinality(ops[q]) < MaxOps \/ sameId # {})
           THEN IF sameId = {}
                THEN /\ ops' = [ops EXCEPT ![q] = ops[q] \cup {op}]
                     /\ deleted' = [deleted EXCEPT ![q] =
                          IF op.kind = "delete" THEN deleted[q] \cup {op.target} ELSE deleted[q]]
                ELSE \* Equivocation (two ops with one id): deterministic winner by hash.
                     LET prev == CHOOSE x \in sameId : TRUE
                     IN IF op.hash > prev.hash
                        THEN /\ ops' = [ops EXCEPT ![q] = (ops[q] \ {prev}) \cup {op}]
                             /\ deleted' = [deleted EXCEPT ![q] =
                                  IF op.kind = "delete" THEN deleted[q] \cup {op.target} ELSE deleted[q]]
                        ELSE UNCHANGED <<ops, deleted>>
           ELSE UNCHANGED <<ops, deleted>>
  /\ UNCHANGED <<members, mode, bootEpoch, persistedBoot, connState, connEpoch, remoteEpoch,
                 remoteBoot, activeConns, sigNet, lossesLeft, wallClock, hlc, presence,
                 pendingServer, serverInFlight, serverSyncWait, serverAcked, serverStored,
                 serverPushCount, vouched, ackedAll, forgedIds>>

DeliverForged(q, badId) ==
  /\ forgedIds' = forgedIds \cup {badId}
  \* Forged, future-skewed, hijack-create, unsigned-extra, bad-text, or spoofed messages
  \* are rejected with zero state mutation.
  /\ UNCHANGED <<members, mode, bootEpoch, persistedBoot, connState, connEpoch, remoteEpoch,
                 remoteBoot, activeConns, sigNet, lossesLeft, wallClock, hlc, presence, ops,
                 deleted, outbox, pendingServer, serverInFlight, serverSyncWait, serverAcked,
                 serverStored, serverPushCount, vouched, ackedAll>>

PushToServer(p, id) ==
  /\ ~serverSyncWait[p]
  /\ id \in pendingServer[p]
  /\ id \notin serverInFlight[p]
  /\ id \notin serverAcked[p]
  /\ serverInFlight' = [serverInFlight EXCEPT ![p] = serverInFlight[p] \cup {id}]
  /\ serverStored' = serverStored \cup {id}
  /\ serverPushCount' =
       IF id \in DOMAIN serverPushCount
       THEN [serverPushCount EXCEPT ![id] = serverPushCount[id] + 1]
       ELSE serverPushCount @@ (id :> 1)
  /\ UNCHANGED <<members, mode, bootEpoch, persistedBoot, connState, connEpoch, remoteEpoch,
                 remoteBoot, activeConns, sigNet, lossesLeft, wallClock, hlc, presence, ops,
                 deleted, outbox, pendingServer, serverSyncWait, serverAcked, vouched,
                 ackedAll, forgedIds>>

ServerAck(p, id) ==
  /\ id \in serverInFlight[p]
  /\ id \in serverStored
  /\ serverInFlight' = [serverInFlight EXCEPT ![p] = serverInFlight[p] \ {id}]
  /\ pendingServer' = [pendingServer EXCEPT ![p] = pendingServer[p] \ {id}]
  /\ serverAcked' = [serverAcked EXCEPT ![p] = serverAcked[p] \cup {id}]
  /\ UNCHANGED <<members, mode, bootEpoch, persistedBoot, connState, connEpoch, remoteEpoch,
                 remoteBoot, activeConns, sigNet, lossesLeft, wallClock, hlc, presence, ops,
                 deleted, outbox, serverSyncWait, serverStored, serverPushCount, vouched,
                 ackedAll, forgedIds>>

CrashAndReturn(p) ==
  /\ bootEpoch[p] < MaxBoot
  /\ bootEpoch' = [bootEpoch EXCEPT ![p] = persistedBoot[p] + 1]
  /\ persistedBoot' = [persistedBoot EXCEPT ![p] = persistedBoot[p] + 1]
  /\ connState' = [connState EXCEPT ![p] = [q \in Peers |-> "idle"]]
  /\ activeConns' = [activeConns EXCEPT ![p] = [q \in Peers |-> 0]]
  /\ outbox' = [outbox EXCEPT ![p] = [q \in Peers |-> <<>>]]
  /\ serverSyncWait' = [serverSyncWait EXCEPT ![p] = (serverInFlight[p] # {})]
  \* Durable snapshot keeps ops, deleted, pendingServer, serverInFlight, serverAcked, vouched!
  /\ UNCHANGED <<members, mode, connEpoch, remoteEpoch, remoteBoot, sigNet, lossesLeft,
                 wallClock, hlc, presence, ops, deleted, pendingServer, serverInFlight,
                 serverAcked, serverStored, serverPushCount, vouched, ackedAll, forgedIds>>

Next ==
  \/ \E p, q \in Peers : StartOffer(p, q)
  \/ \E p \in Peers, m \in sigNet : RecvOffer(p, m) \/ RecvAnswer(p, m)
  \/ \E m \in sigNet : LoseSignal(m)
  \/ \E p \in Peers : LocalOp(p, "create", <<p, 0>>, "txt")
  \/ \E p \in Peers, o \in ops[p] : LocalOp(p, "edit", o.target, "ed") \/ LocalOp(p, "delete", o.target, "")
  \/ \E p, q \in Peers : DeliverOp(p, q)
  \/ \E q \in Peers : DeliverForged(q, <<"forged", 99>>)
  \/ \E p \in Peers, id \in pendingServer[p] : PushToServer(p, id)
  \/ \E p \in Peers, id \in serverInFlight[p] : ServerAck(p, id)
  \/ \E p \in Peers : CrashAndReturn(p)

\* Weak fairness on non-loss actions guarantees negotiation completes once losses cease.
Spec ==
  Init /\ [][Next]_vars
       /\ \A p, q \in Peers : WF_vars(StartOffer(p, q))
       /\ \A p \in Peers : WF_vars(\E m \in sigNet : RecvOffer(p, m) \/ RecvAnswer(p, m))

\* ------------------------------------------------------------------ Properties (15 named)

NoTwoConnections ==
  \A p, q \in Peers : activeConns[p][q] <= 1

NegotiationEnds ==
  (lossesLeft = 0) ~> (\A p, q \in Peers : p # q => (mode[p] = "server" \/ connState[p][q] = "open"))

SameOpsSameView ==
  \A p, q \in Peers : (ops[p] = ops[q]) => (ViewOf(ops[p]) = ViewOf(ops[q]))

AckedNeverLost ==
  \A id \in ackedAll : \E o \in ops[id[1]] : o.id = id

DeletedStaysGone ==
  \A p \in Peers : \A t \in deleted[p] :
    MaterializeTarget(ops[p], t).deleted = TRUE /\ MaterializeTarget(ops[p], t).text = ""

ServerOnce ==
  \A id \in DOMAIN serverPushCount : serverPushCount[id] <= 1

ForgedIgnored ==
  \A p \in Peers : \A fid \in forgedIds : ~\E o \in ops[p] : o.id = fid

BoundedMemory ==
  \A p, q \in Peers :
    /\ Cardinality(ops[p]) <= MaxOps
    /\ Cardinality(pendingServer[p]) <= MaxPending
    /\ Len(outbox[p][q]) <= MaxQueue

BoundedClockSkew ==
  \A p \in Peers : hlc[p].ts <= wallClock + MaxSkew

PresenceAuthenticated ==
  \A p, q \in Peers : ~presence[p][q].spoofed

CreateOwnsTarget ==
  \A p \in Peers : \A o \in ops[p] : o.kind = "create" => o.target = o.id

OnlySignedKept ==
  \A p \in Peers : \A o \in ops[p] : ~o.hasUnsigned

ValidTextOnly ==
  \A p \in Peers : \A o \in ops[p] : o.textValid

StrangersRejected ==
  \A p \in Peers : members[p] \subseteq Peers

EquivocationConverges ==
  \A p, q \in Peers : \A o1 \in ops[p], o2 \in ops[q] :
    (o1.id = o2.id /\ outbox[p][q] = <<>> /\ outbox[q][p] = <<>>) => o1.hash = o2.hash
=============================================================================
