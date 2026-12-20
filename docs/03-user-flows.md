# 03 · User flows

Docs version: v0.17.4 · Last updated: 2026-12-20

## 1. Full journey (overview)

```mermaid
flowchart TD
    A([Open Brewmance]) --> B{Judge pass code?}
    B -- Yes --> J["Redeem pass<br/>(anonymous sign-in, is_judge = true,<br/>badges granted as 'judge pass')"]
    J --> JB["Basics: name, age, gender,<br/>looking for, city"]
    JB --> JD["Connection points<br/>and must-haves"] --> Q
    B -- No --> S["Sign up<br/>(Google / email)"]
    S --> BA["Basics: name, DOB, gender,<br/>looking for, age range, city"]
    BA --> AGE{"Claimed age 18+?"}
    AGE -- No --> X([Stop: 18+ only])
    AGE -- Yes --> CP["Connection points<br/>and must-haves"]
    CP --> P["Upload 2–6 photos<br/>(resized in browser)"]
    P --> V["Live selfie + location check<br/>(see flow 2)"]
    V -- "Skip for now: no badge,<br/>no matching until it's done" --> Q
    V --> U18{"Estimated age<br/>under 18?"}
    U18 -- Yes --> BL(["Blocked: 'CNIC verification<br/>needed, coming soon'"])
    U18 -- No --> Q["Questions: briefcase + scenes,<br/>topics, second date, love coins,<br/>red/green flags, phone at 9pm,<br/>coffee plant, social battery"]
    Q --> G["AI builds vibe profile<br/>+ EmbeddingGemma embedding<br/>(stored, done once)"]
    G --> PAY["Mock payment PKR 300"]
    PAY --> M["Run matching<br/>(trigger: signup)"]
    M --> MC{"Candidate above<br/>minimum score?"}
    MC -- No --> W(["Waiting pool<br/>'We'll find your match'"])
    MC -- Yes --> CARD["Match card for both people"]
    CARD --> DEC{"Both accept?"}
    DEC -- "Someone rejects" --> RJ["Rejection reason asked<br/>Rejecter: cooldown<br/>Other person: back to pool + rematch"]
    DEC -- "Both accept" --> BK["Book café slot<br/>(see flow 4)"]
    BK --> DATE(["Coffee date ☕"])
    DATE --> FB{"How did it go?"}
    FB -- "Went well" --> OK(["Status: dating<br/>(can ask for a new match later)"])
    FB -- "Didn't go well" --> RM["Back to pool<br/>trigger: bad_date"] --> M
```

## 2. Verification (selfie step)

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant N as Next.js server
    participant ML as ML service (HF Space)
    participant DB as Supabase

    Note over B: At photo upload time (earlier step)
    B->>DB: Upload display + thumb to photos/{uid}/...
    B->>N: POST /api/photos/register {path}
    N->>ML: POST /v1/faces/embed (signed URL)
    ML-->>N: {face_found, faces_count, embedding[512]}
    N->>DB: Save photo row + face_embedding (once)

    Note over B: Selfie step
    B->>B: Camera capture (in-app only)
    B->>B: Geolocation → BigDataCloud → detected city
    B->>N: POST /api/verify {selfie, detected_city}
    N->>DB: Load photo embeddings, claimed DOB/gender/city
    N->>ML: POST /v1/verify {selfie, photo embeddings, claimed age/gender}
    ML-->>N: similarities, matched_count, est_age, est_gender
    N->>N: Apply rules: photo badge, age badge, under-18, gender flag, city match
    N->>DB: Insert verifications row, update profile badges + status
    N-->>B: Result screen (badges or what to fix)
    Note over N: Selfie image is discarded, never stored
```

## 3. Match lifecycle

```mermaid
stateDiagram-v2
    [*] --> proposed: matching finds a pair
    proposed --> accepted: both accept
    proposed --> rejected: either rejects
    proposed --> expired: no answer in 48h
    accepted --> booked: slot confirmed
    accepted --> cancelled: either cancels
    booked --> completed_good: both say went well
    booked --> completed_bad: either says didn't go well
    booked --> cancelled: either cancels
    rejected --> [*]
    expired --> [*]
    cancelled --> [*]
    completed_good --> [*]
    completed_bad --> [*]
```

### 3b. User status

Each user's status follows its own small state machine:

```mermaid
stateDiagram-v2
    [*] --> onboarding
    onboarding --> blocked_age: estimated age under 18
    onboarding --> questions: verification passed
    questions --> waiting: vibe profile ready, no match yet
    waiting --> matched: match proposed
    matched --> waiting: was rejected / bad date / expired
    matched --> on_cooldown: user rejected their match
    on_cooldown --> waiting: cooldown over + taps "Find my next match"
    matched --> dating: date went well
    dating --> waiting: asks for a new match
```

## 4. Café booking

```mermaid
sequenceDiagram
    autonumber
    participant A as Person A
    participant N as Next.js server
    participant DB as Supabase
    participant Bp as Person B

    A->>N: GET /api/cafes?city=…  (partner cafés + free slots)
    A->>N: POST /api/bookings {match_id, slot_id}
    N->>DB: booking status = proposed
    DB-->>Bp: Realtime update: "A proposed Sat 5pm at Café X"
    Bp->>N: POST /api/bookings/{id}/confirm
    N->>DB: status = confirmed, voucher_code generated, match → booked
    N-->>A: Voucher code
    N-->>Bp: Voucher code
    Note over A,Bp: Demo profiles auto-confirm so judges can see the full flow
```

> **Planned:** step 1 becomes a map of café pins. Tapping one shows its details and coupon before picking a slot (see `01-product.md`).

## 5. Matching triggers (when matching runs)

```mermaid
flowchart LR
    T1["New user finishes onboarding"] --> RUN
    T2["Match rejected<br/>(rejected person goes straight back)"] --> RUN
    T3["Date didn't go well<br/>(both go back)"] --> RUN
    T4["Cooldown over → user taps<br/>'Find my next match'"] --> RUN
    T5["Match expired"] --> RUN
    RUN["run matching for that user"] --> POOL{"Best candidate in<br/>waiting pool ≥ min score?"}
    POOL -- Yes --> PAIR["Create match<br/>both → matched"]
    POOL -- No --> WAIT["User joins waiting pool"]
    NOTE["No timers or cron.<br/>Each new arrival searches the pool,<br/>so people waiting get picked up<br/>when someone who fits shows up."]
```

## 6. Sign-in & routing

```mermaid
flowchart TD
    V([Opens a page]) --> P{"proxy.ts:<br/>signed in?"}
    P -- "No, protected page" --> A["/auth?next=page"]
    P -- "Yes, or public page" --> PAGE["Shows the page"]
    A --> G["Continue with Google"]
    A --> E["Email + password"]
    A --> J["Judge pass /judge"]
    A --> F["Forgot password?"]
    G --> GO["Google account screen"] --> CB["/auth/callback"]
    GO -- "Cancelled" --> A
    F --> M["Reset email"] --> CB
    CB -- "Reset link" --> R["/auth/reset"] --> NS
    CB --> NS{{"next-step.ts"}}
    E --> NS
    J --> RD["/api/judge/redeem<br/>anonymous sign-in"] --> NS
    NS -- "no profile" --> S1["/onboarding/basics"]
    NS -- "no connection points" --> S7["/onboarding/details"]
    NS -- "onboarding" --> S2["/onboarding/photos or selfie"]
    NS -- "blocked_age" --> S3["/blocked"]
    NS -- "questions" --> S4["/onboarding/questions"]
    NS -- "waiting, matched, on_cooldown" --> S5["/match"]
    NS -- "dating" --> S6["/me"]
```

Until matching starts, people can also go **back** to any earlier step and correct it. Changing photos, date of birth or gender after the selfie check means taking the selfie again.

Every screen has **Sign out** at the top ("Leave judge pass" for judges). "Get started" and "Find my match" open `/auth`, which asks judges whether to carry on or leave the pass, so a normal sign-up never continues a judge's profile. Anyone else who is already signed in goes on to their next step.

Once matching starts, `?next=` takes people back to the page they first asked for. See `12-auth.md`.

## 7. Safety check-in (planned, not built)

```mermaid
flowchart TD
    B(["Booking confirmed"]) --> D["Date starts at the café"]
    D --> Q["Partway through, the app asks<br/>each person: 'All good?'"]
    Q -- "Yes" --> OK(["Saved as ok"])
    Q -- "No" --> H["Saved as not_ok"]
    Q -- "No answer" --> N["Saved as no_answer<br/>reminder shown in the app"]
    H --> S["Offer to share with a trusted contact"]
    N --> S
    S --> W["Share sheet or WhatsApp link, prepared with<br/>café, time and match's first name"]
    W --> U(["The user picks the contact<br/>and sends it themselves"])
```

- The other person is never told how someone answered.
- The app only prepares the message. It doesn't send anything or save the contact.
